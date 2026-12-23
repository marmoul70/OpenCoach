"""Guidage détaillé universel des séances OpenCoach.

Ce module transforme une TrainingSession persistée en fiche explicative
destinée à l'athlète.

La fiche constitue également le futur contrat entre :
- le moteur qui prescrit la séance ;
- l'interface qui explique la séance ;
- l'analyseur qui comparera le prévu au réalisé.

Le modèle TrainingSession reste volontairement léger.
Les explications riches sont dérivées dans cette couche dédiée.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, replace

from opencoach.coaching.warmups import running_cooldown, running_warmup
from opencoach.coaching.breathing import running_breath_advice
from opencoach.models import (
    TrainingSession,
)


@dataclass(
    frozen=True,
    slots=True,
)
class SessionGuidanceIntensityTarget:
    """Cible physiologique affichable dans la fiche athlète."""

    reference: str
    label: str

    minimum: float
    maximum: float

    unit: str

    speed_min_kmh: float | None = None
    speed_max_kmh: float | None = None

    pace_fastest_seconds_per_km: float | None = None
    pace_slowest_seconds_per_km: float | None = None


@dataclass(
    frozen=True,
    slots=True,
)
class SessionGuidanceInterval:
    """Une ligne du déroulé : travail puis repos."""

    work: str
    recovery: str | None = None


@dataclass(
    frozen=True,
    slots=True,
)
class SessionGuidanceStep:
    """Bloc exécutable d'une séance."""

    title: str
    description: str

    duration_minutes: int | None = None

    intensity_target: str | None = None
    heart_rate_target: str | None = None

    intensity_targets: tuple[
        SessionGuidanceIntensityTarget,
        ...,
    ] = ()

    repetitions: int | None = None

    work_distance_meters: int | None = None

    repetition_fast_seconds: float | None = None
    repetition_slow_seconds: float | None = None

    recovery_description: str | None = None

    # Déroulé du travail, une ligne par série, à répéter ``interval_rounds`` fois.
    intervals: tuple[SessionGuidanceInterval, ...] = ()
    interval_rounds: int = 1
    work_total: str | None = None


@dataclass(
    frozen=True,
    slots=True,
)
class SessionGuidance:
    """Fiche détaillée universelle d'une séance."""

    session_type: str

    objective: str

    coach_rationale: str

    terrain_recommendation: str

    preparation: tuple[
        str,
        ...,
    ]

    warmup: tuple[
        SessionGuidanceStep,
        ...,
    ]

    main_set: tuple[
        SessionGuidanceStep,
        ...,
    ]

    cooldown: tuple[
        SessionGuidanceStep,
        ...,
    ]

    execution_advice: tuple[
        str,
        ...,
    ]

    warnings: tuple[
        str,
        ...,
    ]

    analysis_targets: tuple[
        str,
        ...,
    ]


def build_session_guidance(
    session: TrainingSession,
) -> SessionGuidance:
    """Construit la fiche correspondant à une séance réelle."""

    builders = {
        "aerobic_easy": (
            _build_aerobic_easy
        ),
        "long_endurance": (
            _build_long_endurance
        ),
        "threshold": (
            _build_threshold
        ),
        "vo2max": (
            _build_vo2max
        ),
        "speed_development": (
            _build_speed_development
        ),
        "strength_lower_body": (
            _build_strength_lower_body
        ),
        "rest": (
            _build_rest
        ),
        "supplementary": (
            _build_supplementary
        ),
    }

    builder = builders.get(
        session.type,
    )

    guidance = (
        builder(session)
        if builder is not None
        else _build_profiled(session)
    )

    # Les blocs persistés par le générateur décrivent exactement la séance
    # (durées, structure, cibles) : ils priment sur les étapes génériques.
    prescribed_steps = _steps_from_prescription(
        session
    )

    breath = running_breath_advice(session.type)
    if breath is not None and breath not in guidance.execution_advice:
        guidance = replace(
            guidance,
            execution_advice=(*guidance.execution_advice, breath),
        )

    if prescribed_steps is not None:
        warmup, main_set, cooldown = prescribed_steps
        return _with_warmup_detail(
            session,
            replace(
                guidance,
                warmup=warmup,
                main_set=main_set,
                cooldown=cooldown,
            ),
        )

    return _with_warmup_detail(
        session,
        _normalize_guidance_duration(
            session,
            guidance,
        ),
    )


def _with_warmup_detail(session, guidance: SessionGuidance) -> SessionGuidance:
    """Échauffement et retour au calme détaillés ligne par ligne, comme le travail.

    Seulement pour une course avec une seule étape de chaque : la montre reçoit
    toujours une étape, le détail ne sert qu'à l'écran.
    """

    def detailed(steps, lines_for):
        if len(steps) != 1 or steps[0].intervals:
            return steps
        lines = lines_for(session.type, steps[0].duration_minutes)
        if not lines:
            return steps
        return (replace(steps[0], intervals=tuple(SessionGuidanceInterval(work=line) for line in lines)),)

    return replace(
        guidance,
        warmup=detailed(guidance.warmup, running_warmup),
        cooldown=detailed(guidance.cooldown, running_cooldown),
    )


_PRESCRIBED_PHASES = frozenset(
    {
        "warmup",
        "main",
        "easy",
        "recovery",
        "cooldown",
    }
)


def _steps_from_prescription(
    session: TrainingSession,
) -> (
    tuple[
        tuple[SessionGuidanceStep, ...],
        tuple[SessionGuidanceStep, ...],
        tuple[SessionGuidanceStep, ...],
    ]
    | None
):
    """Traduit les blocs prescrits en étapes de la fiche.

    Seules les prescriptions complètes (phase, nom et description sur chaque
    bloc, au moins un bloc principal) sont utilisées ; les anciennes
    prescriptions gardent le comportement historique.
    """

    if session.type == "rest":
        return None

    prescription = session.prescription

    if not isinstance(prescription, dict):
        return None

    blocks = prescription.get("blocks")

    if not isinstance(blocks, list) or not blocks:
        return None

    for block in blocks:
        if (
            not isinstance(block, dict)
            or block.get("phase") not in _PRESCRIBED_PHASES
            or not isinstance(block.get("name"), str)
            or not isinstance(block.get("description"), str)
        ):
            return None

    if not any(block["phase"] == "main" for block in blocks):
        return None

    warmup: list[SessionGuidanceStep] = []
    main_set: list[SessionGuidanceStep] = []
    cooldown: list[SessionGuidanceStep] = []
    structured_used = False

    for block in blocks:
        step = _step_from_block(block)

        if block["phase"] == "main" and not structured_used:
            structured_used = True
            step = _with_interval_details(session, step)

        if block["phase"] == "warmup":
            warmup.append(step)
        elif block["phase"] == "cooldown":
            cooldown.append(step)
        else:
            main_set.append(step)

    if session.type in _STRENGTH_TYPES:
        if not warmup:
            warmup.append(_STRENGTH_WARMUP)
        if not cooldown:
            cooldown.append(_STRENGTH_COOLDOWN)

    return (
        tuple(warmup),
        tuple(main_set),
        tuple(cooldown),
    )


_STRENGTH_TYPES = frozenset(
    {
        "strength_lower_body",
        "strength_core",
    }
)

_STRENGTH_WARMUP = SessionGuidanceStep(
    title="Mobilité dynamique",
    description=(
        "2 à 3 min : cercles de chevilles et de hanches, montées de genoux, "
        "quelques squats sans charge avant la première série."
    ),
)

_STRENGTH_COOLDOWN = SessionGuidanceStep(
    title="Retour au calme",
    description=(
        "Quelques minutes d'étirements doux des mollets, cuisses "
        "et fessiers, sans forcer."
    ),
)

_EXERCISE_ITEM_PATTERN = re.compile(r"\s*(\d+\))\s*")


_EXERCISE_NAME_PATTERN = re.compile(r"^\d+\)\s*(.+?)\s+\d+\s×\s")


def _with_exercise_guide(line: str) -> str:
    """Ajoute sous l'exercice comment le faire et l'erreur à éviter."""

    from opencoach.planning.sessions.prescription.exercise_guide import guide_for

    match = _EXERCISE_NAME_PATTERN.match(line)
    guide = guide_for(match.group(1)) if match else None
    if guide is None:
        return line
    return f"{line}\n   → {guide.describe()}"


def _format_exercise_list(
    description: str,
) -> str:
    """Met un exercice par ligne : « Exercices : 1) …; 2) … » → liste."""

    marker = "Exercices :"
    position = description.find(marker)

    if position < 0:
        return description

    before = description[:position].strip()
    rest = description[position + len(marker):]
    end = rest.find(". ")
    items_text = rest if end < 0 else rest[:end]
    after = "" if end < 0 else rest[end + 2:].strip()

    items = [
        item.strip(" ;.")
        for item in _EXERCISE_ITEM_PATTERN.split(items_text)
        if item.strip(" ;.")
    ]
    lines = [
        _with_exercise_guide(f"{items[index]} {items[index + 1]}")
        for index in range(0, len(items) - 1, 2)
        if re.fullmatch(r"\d+\)", items[index])
    ]

    if not lines:
        return description

    parts = [
        part
        for part in (
            before.removesuffix("Structure :").strip(),
            "Exercices :\n" + "\n".join(lines),
            after,
        )
        if part
    ]
    return "\n".join(parts)


def _step_from_block(
    block: dict,
) -> SessionGuidanceStep:
    duration = block.get("duration_minutes")
    description = _format_exercise_list(
        block["description"].strip()
    )

    intensity = block.get("intensity")
    raw_targets = (
        intensity.get("targets")
        if isinstance(intensity, dict)
        else None
    )
    advice = (
        intensity.get("guidance")
        if isinstance(intensity, dict)
        else None
    )

    # Les consignes d'intensité sont reprises sur le cœur de séance
    # seulement, pour ne pas répéter la même phrase sur chaque bloc facile.
    if block.get("phase") == "main" and isinstance(advice, list):
        extra = " ".join(
            line.strip()
            for line in advice
            if isinstance(line, str)
            and line.strip()
            and line.strip() not in description
        )
        if extra:
            description = f"{description} {extra}".strip()

    return SessionGuidanceStep(
        title=block["name"],
        description=description,
        duration_minutes=(
            duration
            if type(duration) is int and duration > 0
            else None
        ),
        intensity_targets=_parse_intensity_targets(
            raw_targets
        ),
    )


_RECOVERY_STYLE = {
    "threshold": "en trottinant",
    "aerobic_endurance": "en trottinant",
    "vo2max": "en trottinant ou en marchant",
    "speed_development": "en marchant",
    "uphill_threshold": "en redescendant tranquillement",
    "uphill_strength": "en redescendant tranquillement",
    "downhill_specificity": "en remontant tranquillement",
    "pre_race_activation": "en marchant ou en trottinant",
}

_STRUCTURE_TEXT = re.compile(r"\s*Structure : .*?\.(?=\s|$)")


def _unit_seconds(value, unit) -> int | None:
    if not isinstance(value, (int, float)) or value <= 0:
        return None
    return round(value * 60) if unit == "minutes" else round(value)


def _readable_seconds(seconds: int) -> str:
    minutes, rest = divmod(seconds, 60)
    if minutes == 0:
        return f"{rest} s"
    return f"{minutes} min {rest:02d}" if rest else f"{minutes} min"


def _with_interval_rows(
    session: TrainingSession,
    step: SessionGuidanceStep,
) -> SessionGuidanceStep:
    """Déroulé lisible : répétitions, durée de travail et repos de chaque série."""

    prescription = session.prescription
    structure = (
        prescription.get("work_structure")
        if isinstance(prescription, dict)
        else None
    )
    if not isinstance(structure, dict):
        return step

    circuit = structure.get("circuit")
    rows: list[SessionGuidanceInterval] = []
    rounds = 1
    total = 0
    if isinstance(circuit, dict) and isinstance(circuit.get("steps"), list):
        rounds = circuit.get("repetitions") or 1
        for item in circuit["steps"]:
            seconds = _unit_seconds(item.get("duration_seconds"), "seconds")
            if seconds is None:
                return step
            rows.append(
                SessionGuidanceInterval(
                    work=f"{item.get('description')} : {_readable_seconds(seconds)}"
                )
            )
    else:
        intervals = structure.get("intervals")
        if not isinstance(intervals, list) or not intervals:
            return step
        style = _RECOVERY_STYLE.get(session.type)
        for interval in intervals:
            repetitions = interval.get("repetitions") or 1
            seconds = _unit_seconds(
                interval.get("work_duration"), interval.get("work_unit")
            )
            distance = interval.get("work_distance_meters")
            if seconds is None and distance is None:
                return step
            effort = (
                _readable_seconds(seconds)
                if seconds is not None
                else f"{distance} m"
            )
            total += repetitions * (seconds or 0)
            rest = _unit_seconds(
                interval.get("recovery_duration"), interval.get("recovery_unit")
            )
            recovery = None
            if rest is not None:
                recovery = _readable_seconds(rest)
                if style:
                    recovery = f"{recovery} {style}"
            rows.append(
                SessionGuidanceInterval(
                    work=f"{repetitions} × {effort}" if repetitions > 1 else effort,
                    recovery=recovery,
                )
            )
        # Motif répété (fartlek, pyramide doublée) : écrit une seule fois.
        for size in range(1, len(rows) // 2 + 1):
            if (
                len(rows) % size == 0
                and rows[:size] * (len(rows) // size) == rows
            ):
                rounds = len(rows) // size
                rows = rows[:size]
                break

    return replace(
        step,
        description=_STRUCTURE_TEXT.sub("", step.description, count=1).strip(),
        intervals=tuple(rows),
        interval_rounds=rounds,
        work_total=_readable_seconds(total) if total else None,
    )


def _with_interval_details(
    session: TrainingSession,
    step: SessionGuidanceStep,
) -> SessionGuidanceStep:
    """Ajoute répétitions, distance et récupération au bloc principal."""

    step = _with_interval_rows(session, step)
    structured = _build_structured_main_step(
        session,
        fallback_title=step.title,
        fallback_description=step.description,
    )

    if structured is None:
        return step

    prescription = session.prescription
    structure = (
        prescription.get("work_structure")
        if isinstance(prescription, dict)
        else None
    )
    intervals = (
        structure.get("intervals")
        if isinstance(structure, dict)
        else None
    )

    # Plusieurs formats d'intervalles (pyramide, fartlek…) : la description
    # du bloc détaille déjà la structure, on n'en isole pas un seul.
    if not isinstance(intervals, list) or len(intervals) != 1:
        return step

    return replace(
        step,
        title=structured.title,
        repetitions=structured.repetitions,
        work_distance_meters=structured.work_distance_meters,
        repetition_fast_seconds=structured.repetition_fast_seconds,
        repetition_slow_seconds=structured.repetition_slow_seconds,
        recovery_description=structured.recovery_description,
    )


def _normalize_guidance_duration(
    session: TrainingSession,
    guidance: SessionGuidance,
) -> SessionGuidance:
    """Respecte les durées prescrites, puis applique le fallback historique."""

    if session.type == "rest":
        return guidance

    prescribed_guidance = _apply_prescribed_block_durations(
        session,
        guidance,
    )

    if prescribed_guidance is not None:
        return prescribed_guidance

    if len(guidance.main_set) != 1:
        return guidance

    main_step = guidance.main_set[0]

    if main_step.duration_minutes is None:
        return guidance

    warmup_minutes = sum(
        step.duration_minutes or 0
        for step in guidance.warmup
    )

    cooldown_minutes = sum(
        step.duration_minutes or 0
        for step in guidance.cooldown
    )

    reserved_minutes = (
        warmup_minutes
        + cooldown_minutes
    )

    if reserved_minutes <= 0:
        return guidance

    main_minutes = (
        session.duration_minutes
        - reserved_minutes
    )

    if main_minutes <= 0:
        return guidance

    return replace(
        guidance,
        main_set=(
            replace(
                main_step,
                duration_minutes=main_minutes,
            ),
        ),
    )


def _apply_prescribed_block_durations(
    session: TrainingSession,
    guidance: SessionGuidance,
) -> SessionGuidance | None:
    """Applique les durées persistées lorsque les blocs correspondent aux étapes.

    La correspondance est positionnelle : échauffement, cœur de séance,
    retour au calme. On ne devine jamais une phase et on ne répartit pas
    les minutes si la structure ou le total ne sont pas cohérents.
    """

    prescription = session.prescription

    if not isinstance(prescription, dict):
        return None

    blocks = prescription.get("blocks")

    if not isinstance(blocks, list) or not blocks:
        return None

    steps = (
        *guidance.warmup,
        *guidance.main_set,
        *guidance.cooldown,
    )

    if len(blocks) != len(steps):
        return None

    durations: list[int] = []

    for block in blocks:
        if not isinstance(block, dict):
            return None

        duration = block.get("duration_minutes")

        # bool est un sous-type de int en Python : on l'exclut explicitement.
        if type(duration) is not int or duration <= 0:
            return None

        durations.append(duration)

    if sum(durations) != session.duration_minutes:
        return None

    cursor = 0

    def apply_durations(
        phase_steps: tuple[SessionGuidanceStep, ...],
    ) -> tuple[SessionGuidanceStep, ...]:
        nonlocal cursor
        updated = tuple(
            replace(
                step,
                duration_minutes=durations[cursor + index],
            )
            for index, step in enumerate(phase_steps)
        )
        cursor += len(phase_steps)
        return updated

    return replace(
        guidance,
        warmup=apply_durations(guidance.warmup),
        main_set=apply_durations(guidance.main_set),
        cooldown=apply_durations(guidance.cooldown),
    )


def _build_intensity_targets(
    session: TrainingSession,
) -> tuple[
    SessionGuidanceIntensityTarget,
    ...,
]:
    """Construit les cibles affichables depuis la prescription persistée."""

    prescription = (
        session.prescription
    )

    if not isinstance(
        prescription,
        dict,
    ):
        return ()

    intensity = prescription.get(
        "intensity"
    )

    if not isinstance(
        intensity,
        dict,
    ):
        return ()

    return _parse_intensity_targets(
        intensity.get(
            "targets"
        )
    )


def _parse_intensity_targets(
    raw_targets: object,
) -> tuple[
    SessionGuidanceIntensityTarget,
    ...,
]:
    """Lit une liste de cibles persistées (séance ou bloc)."""

    if not isinstance(
        raw_targets,
        list,
    ):
        return ()

    targets: list[
        SessionGuidanceIntensityTarget
    ] = []

    for raw_target in raw_targets:
        if not isinstance(
            raw_target,
            dict,
        ):
            continue

        reference = raw_target.get(
            "reference"
        )
        label = raw_target.get(
            "label"
        )
        minimum = raw_target.get(
            "minimum"
        )
        maximum = raw_target.get(
            "maximum"
        )
        unit = raw_target.get(
            "unit"
        )

        if (
            not isinstance(reference, str)
            or not isinstance(label, str)
            or not isinstance(
                minimum,
                (int, float),
            )
            or not isinstance(
                maximum,
                (int, float),
            )
            or not isinstance(unit, str)
        ):
            continue

        speed_min_kmh = _optional_float(
            raw_target.get("speed_min_kmh")
        )
        speed_max_kmh = _optional_float(
            raw_target.get("speed_max_kmh")
        )

        pace_fastest = _optional_float(
            raw_target.get("pace_fastest_seconds_per_km")
        )
        pace_slowest = _optional_float(
            raw_target.get("pace_slowest_seconds_per_km")
        )

        derived = raw_target.get(
            "derived"
        )

        if isinstance(
            derived,
            dict,
        ):
            speed = derived.get(
                "speed_kmh"
            )

            if isinstance(
                speed,
                dict,
            ):
                raw_minimum = speed.get(
                    "minimum"
                )
                raw_maximum = speed.get(
                    "maximum"
                )

                if isinstance(
                    raw_minimum,
                    (int, float),
                ):
                    speed_min_kmh = float(
                        raw_minimum
                    )

                if isinstance(
                    raw_maximum,
                    (int, float),
                ):
                    speed_max_kmh = float(
                        raw_maximum
                    )

            pace = derived.get(
                "pace_seconds_per_km"
            )

            if isinstance(
                pace,
                dict,
            ):
                raw_fastest = pace.get(
                    "fastest"
                )
                raw_slowest = pace.get(
                    "slowest"
                )

                if isinstance(
                    raw_fastest,
                    (int, float),
                ):
                    pace_fastest = float(
                        raw_fastest
                    )

                if isinstance(
                    raw_slowest,
                    (int, float),
                ):
                    pace_slowest = float(
                        raw_slowest
                    )

        targets.append(
            SessionGuidanceIntensityTarget(
                reference=reference,
                label=label,
                minimum=float(
                    minimum
                ),
                maximum=float(
                    maximum
                ),
                unit=unit,
                speed_min_kmh=(
                    speed_min_kmh
                ),
                speed_max_kmh=(
                    speed_max_kmh
                ),
                pace_fastest_seconds_per_km=(
                    pace_fastest
                ),
                pace_slowest_seconds_per_km=(
                    pace_slowest
                ),
            )
        )

    return tuple(
        targets
    )


def _optional_float(
    value: object,
) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _build_structured_main_step(
    session: TrainingSession,
    *,
    fallback_title: str,
    fallback_description: str,
) -> SessionGuidanceStep | None:
    """Construit un bloc principal depuis la prescription persistée."""

    prescription = session.prescription

    if not isinstance(
        prescription,
        dict,
    ):
        return None

    structure = prescription.get(
        "work_structure"
    )

    if not isinstance(
        structure,
        dict,
    ):
        return None

    intervals = structure.get(
        "intervals"
    )

    if (
        isinstance(
            intervals,
            list,
        )
        and intervals
    ):
        interval = intervals[0]

        if not isinstance(
            interval,
            dict,
        ):
            return None

        repetitions = interval.get(
            "repetitions"
        )

        work_distance = interval.get(
            "work_distance_meters"
        )

        target = interval.get(
            "repetition_target"
        )

        fast_seconds = None
        slow_seconds = None

        if isinstance(
            target,
            dict,
        ):
            raw_fast = target.get(
                "fast_seconds"
            )
            raw_slow = target.get(
                "slow_seconds"
            )

            if isinstance(
                raw_fast,
                (int, float),
            ):
                fast_seconds = float(
                    raw_fast
                )

            if isinstance(
                raw_slow,
                (int, float),
            ):
                slow_seconds = float(
                    raw_slow
                )

        recovery_description = (
            _format_recovery(
                interval
            )
        )

        title = fallback_title

        if (
            isinstance(
                repetitions,
                int,
            )
            and repetitions > 0
            and isinstance(
                work_distance,
                int,
            )
            and work_distance > 0
        ):
            title = (
                f"{repetitions} × "
                f"{work_distance} m"
            )

        return SessionGuidanceStep(
            title=title,
            description=(
                fallback_description
            ),
            duration_minutes=None,
            intensity_target=(
                session.intensity
                or None
            ),
            heart_rate_target=(
                session.heart_rate_zone
            ),
            intensity_targets=(
                _build_intensity_targets(
                    session
                )
            ),
            repetitions=(
                repetitions
                if isinstance(
                    repetitions,
                    int,
                )
                else None
            ),
            work_distance_meters=(
                work_distance
                if isinstance(
                    work_distance,
                    int,
                )
                else None
            ),
            repetition_fast_seconds=(
                fast_seconds
            ),
            repetition_slow_seconds=(
                slow_seconds
            ),
            recovery_description=(
                recovery_description
            ),
        )

    return None


def _format_recovery(
    interval: dict,
) -> str | None:
    duration = interval.get(
        "recovery_duration"
    )

    unit = interval.get(
        "recovery_unit"
    )

    if not isinstance(
        duration,
        (int, float),
    ):
        return None

    if unit == "seconds":
        return (
            f"{int(duration)} s"
        )

    if unit == "minutes":
        return (
            f"{duration:g} min"
        )

    if isinstance(
        unit,
        str,
    ):
        return (
            f"{duration:g} {unit}"
        )

    return None


def _main_session_step(
    session: TrainingSession,
    *,
    fallback_title: str,
    fallback_description: str,
) -> SessionGuidanceStep:
    """Construit un bloc principal concis depuis la prescription."""

    structured = (
        _build_structured_main_step(
            session,
            fallback_title=(
                fallback_title
            ),
            fallback_description=(
                fallback_description
            ),
        )
    )

    if structured is not None:
        return structured

    return SessionGuidanceStep(
        title=fallback_title,
        description=(
            fallback_description
        ),
        duration_minutes=(
            session.duration_minutes
        ),
        intensity_target=(
            session.intensity
            or None
        ),
        heart_rate_target=(
            session.heart_rate_zone
        ),
        intensity_targets=(
            _build_intensity_targets(
                session
            )
        ),
    )


def _build_aerobic_easy(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Développer l'endurance aérobie tout en maintenant "
            "une charge physiologique faible."
        ),
        coach_rationale=(
            "Cette séance construit la base d'endurance, favorise "
            "la récupération entre les séances de qualité et permet "
            "d'accumuler du volume sans fatigue excessive."
        ),
        terrain_recommendation=(
            "Terrain facile et régulier. Une légère variation de relief "
            "est acceptable tant qu'elle ne transforme pas la séance "
            "en travail d'intensité."
        ),
        preparation=(
            "Partir suffisamment hydraté.",
            (
                "Choisir une allure qui permet de courir relâché "
                "dès les premières minutes."
            ),
        ),
        warmup=(
            SessionGuidanceStep(
                title="Mise en route",
                description=(
                    "Commencer très facilement puis laisser "
                    "l'allure augmenter naturellement."
                ),
                duration_minutes=10,
                intensity_target="très facile",
            ),
        ),
        main_set=(
            _main_session_step(
                session,
                fallback_title="Endurance facile",
                fallback_description=(
                    "Courir à une intensité confortable et stable. "
                    "La respiration doit rester contrôlée et "
                    "la sensation d'effort modérée."
                ),
            ),
        ),
        cooldown=(
            SessionGuidanceStep(
                title="Fin de séance",
                description=(
                    "Terminer les dernières minutes tranquillement "
                    "sans chercher à accélérer."
                ),
                duration_minutes=5,
                intensity_target="très facile",
            ),
        ),
        execution_advice=(
            (
                "L'objectif n'est pas de battre une allure moyenne "
                "mais de respecter une faible intensité."
            ),
            (
                "Ralentir dans les montées si nécessaire pour "
                "conserver la cible physiologique."
            ),
        ),
        warnings=(
            (
                "Éviter de transformer la fin de séance "
                "en tempo ou en compétition."
            ),
        ),
        analysis_targets=(
            "duration",
            "distance",
            "pace",
            "heart_rate",
            "heart_rate_drift",
            "elevation_gain",
        ),
    )


def _build_long_endurance(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Développer l'endurance prolongée et la capacité "
            "à maintenir un effort durable."
        ),
        coach_rationale=(
            "La sortie longue prépare l'organisme à soutenir un effort "
            "sur une durée importante et développe la résistance "
            "musculaire, énergétique et mentale."
        ),
        terrain_recommendation=(
            "Un terrain proche de celui de ta prochaine course : en trail, "
            "du relief et des sentiers techniques, petit à petit."
        ),
        preparation=(
            (
                "Prévoir hydratation et ravitaillement adaptés "
                "à la durée de la séance."
            ),
            (
                "Vérifier le matériel avant le départ pour éviter "
                "les interruptions inutiles."
            ),
        ),
        warmup=(
            SessionGuidanceStep(
                title="Départ progressif",
                description=(
                    "Les premières minutes doivent être particulièrement "
                    "faciles afin de laisser l'organisme monter en régime."
                ),
                duration_minutes=20,
                intensity_target="facile",
            ),
        ),
        main_set=(
            _main_session_step(
                session,
                fallback_title="Sortie longue",
                fallback_description=(
                    "Maintenir un effort durable et contrôlé pendant "
                    "l'ensemble de la sortie."
                ),
            ),
        ),
        cooldown=(
            SessionGuidanceStep(
                title="Retour au calme",
                description=(
                    "Réduire progressivement l'intensité "
                    "sur la fin de la sortie."
                ),
                duration_minutes=10,
                intensity_target="très facile",
            ),
        ),
        execution_advice=(
            (
                "Commencer volontairement en retenue : "
                "la qualité de la seconde moitié compte davantage."
            ),
            (
                "Sur terrain vallonné, raisonner en intensité "
                "plutôt qu'en allure instantanée."
            ),
            (
                "Tester la stratégie d'hydratation et de nutrition "
                "lorsque la durée le justifie."
            ),
        ),
        warnings=(
            "Éviter un départ trop rapide.",
            (
                "Ne pas transformer systématiquement la sortie longue "
                "en séance de haute intensité."
            ),
        ),
        analysis_targets=(
            "duration",
            "distance",
            "pace",
            "heart_rate",
            "heart_rate_drift",
            "elevation_gain",
            "elevation_loss",
            "nutrition",
        ),
    )


def _build_threshold(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Améliorer la capacité à soutenir une intensité élevée "
            "proche du seuil sans dérive excessive."
        ),
        coach_rationale=(
            "Le travail au seuil améliore l'endurance à haute intensité "
            "et la capacité à maintenir une allure soutenue de manière "
            "contrôlée."
        ),
        terrain_recommendation=(
            "Terrain régulier, faux-plat léger ou montée stable. "
            "Éviter les interruptions et les variations brutales "
            "qui rendent l'intensité difficile à contrôler."
        ),
        preparation=(
            (
                "Arriver relativement frais afin que la séance "
                "mesure réellement la capacité au seuil."
            ),
        ),
        warmup=(
            SessionGuidanceStep(
                title="Échauffement facile",
                description=(
                    "Course facile et progressive avant le travail "
                    "de qualité."
                ),
                duration_minutes=20,
                intensity_target="facile",
            ),
            SessionGuidanceStep(
                title="Préparation à l'intensité",
                description=(
                    "Quelques accélérations progressives courtes "
                    "pour préparer le passage au seuil."
                ),
                duration_minutes=4,
            ),
        ),
        main_set=(
            _main_session_step(
                session,
                fallback_title="Travail au seuil",
                fallback_description=(
                    "Réaliser le bloc prévu autour de l'intensité seuil "
                    "en recherchant régularité et maîtrise."
                ),
            ),
        ),
        cooldown=(
            SessionGuidanceStep(
                title="Retour au calme",
                description="Course facile après le dernier bloc.",
                duration_minutes=10,
                intensity_target="facile",
            ),
        ),
        execution_advice=(
            (
                "Le premier bloc doit sembler contrôlé. "
                "L'intensité doit devenir exigeante progressivement."
            ),
            (
                "Chercher une intensité régulière plutôt que "
                "des variations d'allure importantes."
            ),
        ),
        warnings=(
            (
                "Un départ trop rapide peut transformer le travail "
                "au seuil en effort VO2max."
            ),
            (
                "Ne pas chercher systématiquement une fréquence "
                "cardiaque cible dès les premières minutes du bloc."
            ),
        ),
        analysis_targets=(
            "pace",
            "speed",
            "heart_rate",
            "heart_rate_drift",
            "interval_consistency",
            "recovery",
            "elevation_gain",
        ),
    )


def _build_vo2max(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Développer la puissance aérobie et la capacité "
            "à soutenir des intensités proches de la VMA."
        ),
        coach_rationale=(
            "Les répétitions à haute intensité sollicitent fortement "
            "le système aérobie et permettent de développer "
            "la puissance maximale utilisable en course."
        ),
        terrain_recommendation=(
            "Piste, route plate, faux-plat régulier ou montée constante "
            "selon le format prescrit."
        ),
        preparation=(
            (
                "Cette séance doit idéalement être réalisée avec "
                "un niveau de fraîcheur suffisant."
            ),
        ),
        warmup=(
            SessionGuidanceStep(
                title="Échauffement",
                description=(
                    "Course facile progressive avant les répétitions."
                ),
                duration_minutes=20,
                intensity_target="facile",
            ),
            SessionGuidanceStep(
                title="Accélérations",
                description=(
                    "3 à 4 accélérations progressives courtes "
                    "avec récupération complète."
                ),
                duration_minutes=5,
            ),
        ),
        main_set=(
            _main_session_step(
                session,
                fallback_title="Bloc VO2max",
                fallback_description=(
                    "Réaliser les répétitions prévues à haute intensité "
                    "en conservant une exécution régulière."
                ),
            ),
        ),
        cooldown=(
            SessionGuidanceStep(
                title="Retour au calme",
                description="Course très facile.",
                duration_minutes=10,
                intensity_target="facile",
            ),
        ),
        execution_advice=(
            (
                "La première répétition ne doit pas être "
                "la plus rapide de toute la séance."
            ),
            (
                "Chercher à conserver une qualité similaire "
                "sur l'ensemble des répétitions."
            ),
        ),
        warnings=(
            "Éviter les départs en sprint.",
            (
                "Si l'allure s'effondre fortement, la cible initiale "
                "était probablement trop ambitieuse."
            ),
        ),
        analysis_targets=(
            "pace",
            "speed",
            "heart_rate",
            "max_heart_rate",
            "interval_consistency",
            "recovery",
            "cadence",
        ),
    )


def _build_speed_development(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Développer la vitesse, l'économie de course "
            "et la qualité gestuelle à haute allure."
        ),
        coach_rationale=(
            "Le travail de vitesse améliore la coordination "
            "neuromusculaire et permet de courir vite sans accumuler "
            "nécessairement une forte fatigue métabolique."
        ),
        terrain_recommendation=(
            "Surface régulière, sûre et suffisamment plate. "
            "Une piste est idéale pour les répétitions mesurées."
        ),
        preparation=(
            (
                "Prendre le temps de s'échauffer : "
                "la vitesse nécessite des muscles bien préparés."
            ),
        ),
        warmup=(
            SessionGuidanceStep(
                title="Course facile",
                description="Échauffement progressif.",
                duration_minutes=20,
                intensity_target="facile",
            ),
            SessionGuidanceStep(
                title="Éducatifs et accélérations",
                description=(
                    "Préparer progressivement la foulée "
                    "avant les efforts rapides."
                ),
                duration_minutes=8,
            ),
        ),
        main_set=(
            _main_session_step(
                session,
                fallback_title="Développement de la vitesse",
                fallback_description=(
                    "Réaliser les répétitions rapides avec une foulée "
                    "relâchée, dynamique et techniquement propre."
                ),
            ),
        ),
        cooldown=(
            SessionGuidanceStep(
                title="Retour au calme",
                description="Course très facile.",
                duration_minutes=10,
                intensity_target="facile",
            ),
        ),
        execution_advice=(
            "Privilégier la qualité à la quantité.",
            (
                "Chercher vitesse et relâchement plutôt qu'un effort "
                "désordonné à intensité maximale."
            ),
        ),
        warnings=(
            (
                "Arrêter les répétitions rapides si la technique "
                "se dégrade fortement."
            ),
        ),
        analysis_targets=(
            "pace",
            "speed",
            "cadence",
            "interval_consistency",
            "recovery",
        ),
    )


def _build_strength_lower_body(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Renforcer les membres inférieurs et améliorer "
            "la robustesse nécessaire à la course."
        ),
        coach_rationale=(
            "Le renforcement contribue à la tolérance mécanique, "
            "à la stabilité et à l'économie de mouvement."
        ),
        terrain_recommendation=(
            "Espace stable et sécurisé permettant d'exécuter "
            "les mouvements avec contrôle."
        ),
        preparation=(
            (
                "Préparer les articulations avec quelques mouvements "
                "dynamiques avant les exercices chargés."
            ),
        ),
        warmup=(
            SessionGuidanceStep(
                title="Mobilité dynamique",
                description=(
                    "Mobiliser chevilles, genoux, hanches "
                    "et chaîne postérieure."
                ),
                duration_minutes=8,
            ),
        ),
        main_set=(
            _main_session_step(
                session,
                fallback_title="Renforcement membres inférieurs",
                fallback_description=(
                    "Exécuter les exercices prévus avec contrôle, "
                    "amplitude adaptée et technique stable."
                ),
            ),
        ),
        cooldown=(),
        execution_advice=(
            (
                "Conserver une exécution propre avant de chercher "
                "à augmenter la charge ou le nombre de répétitions."
            ),
        ),
        warnings=(
            (
                "Une douleur articulaire aiguë n'est pas "
                "un objectif normal du renforcement."
            ),
        ),
        analysis_targets=(
            "duration",
            "completion",
            "perceived_effort",
        ),
    )


def _build_rest(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective="Permettre l'assimilation de l'entraînement.",
        coach_rationale=(
            "La récupération fait partie du programme. "
            "Elle permet de transformer la charge d'entraînement "
            "en adaptation."
        ),
        terrain_recommendation="Aucun terrain spécifique.",
        preparation=(),
        warmup=(),
        main_set=(
            SessionGuidanceStep(
                title="Récupération",
                description=(
                    "Repos ou activité très légère selon les sensations."
                ),
            ),
        ),
        cooldown=(),
        execution_advice=(
            "Privilégier sommeil, hydratation et récupération.",
        ),
        warnings=(
            (
                "Éviter de remplacer spontanément le repos "
                "par une séance intense."
            ),
        ),
        analysis_targets=(
            "wellness",
            "fatigue",
            "sleep",
        ),
    )


def _build_supplementary(
    session: TrainingSession,
) -> SessionGuidance:
    return SessionGuidance(
        session_type=session.type,
        objective=(
            "Séance faite en plus du programme."
        ),
        coach_rationale=(
            "Elle compte dans ta charge de la semaine, sans changer "
            "ce que le coach a prévu."
        ),
        terrain_recommendation="Selon l'activité réalisée.",
        preparation=(),
        warmup=(),
        main_set=(
            _main_session_step(
                session,
                fallback_title=session.title,
                fallback_description=(
                    "Activité supplémentaire enregistrée."
                ),
            ),
        ),
        cooldown=(),
        execution_advice=(),
        warnings=(
            (
                "Une activité supplémentaire augmente la charge "
                "même lorsqu'elle n'était pas prévue."
            ),
        ),
        analysis_targets=(
            "duration",
            "distance",
            "training_load",
            "heart_rate",
        ),
    )


def _build_generic(
    session: TrainingSession,
) -> SessionGuidance:
    """Fallback pour les futurs types encore non documentés."""

    return SessionGuidance(
        session_type=session.type,
        objective=(
            session.title
            or "Réaliser la séance planifiée."
        ),
        coach_rationale=(
            "Cette séance fait partie de la progression "
            "construite par OpenCoach."
        ),
        terrain_recommendation=(
            "Choisir un environnement compatible avec "
            "les consignes de la séance."
        ),
        preparation=(),
        warmup=(),
        main_set=(
            _main_session_step(
                session,
                fallback_title=session.title,
                fallback_description=(
                    "Respecter les consignes prévues "
                    "pour cette séance."
                ),
            ),
        ),
        cooldown=(),
        execution_advice=(
            "Privilégier la qualité d'exécution.",
        ),
        warnings=(),
        analysis_targets=(
            "duration",
            "distance",
            "heart_rate",
        ),
    )


@dataclass(
    frozen=True,
    slots=True,
)
class _SessionProfile:
    """Textes explicatifs d'un type de séance sans builder dédié."""

    objective: str
    coach_rationale: str
    terrain_recommendation: str
    main_description: str
    preparation: tuple[str, ...] = ()
    execution_advice: tuple[str, ...] = ()
    warnings: tuple[str, ...] = ()
    analysis_targets: tuple[str, ...] = (
        "duration",
        "heart_rate",
        "perceived_effort",
    )


_PROFILES: dict[str, _SessionProfile] = {
    "uphill_strength": _SessionProfile(
        objective=(
            "Développer la force spécifique en montée : poussée, "
            "gainage et foulée dynamique."
        ),
        coach_rationale=(
            "Les montées courtes et soutenues renforcent les muscles "
            "sollicités en trail sans les chocs de la course rapide "
            "sur le plat."
        ),
        terrain_recommendation=(
            "Côte régulière de 6 à 12 % sur sentier ou route, assez "
            "longue pour la durée de chaque répétition."
        ),
        main_description=(
            "Montées dynamiques, retour en trottinant ou en marchant "
            "en descente."
        ),
        preparation=(
            "Repérer la côte avant la séance et finir l'échauffement "
            "à son pied.",
        ),
        execution_advice=(
            "Buste légèrement penché vers l'avant, petits pas rapides, "
            "bras actifs.",
            "Garder la même qualité de foulée de la première à la "
            "dernière montée.",
            "La récupération se fait en redescendant tranquillement.",
        ),
        warnings=(
            "Si la pente est trop raide pour courir, passer en marche "
            "active plutôt que de se désunir.",
        ),
        analysis_targets=(
            "duration",
            "elevation_gain",
            "heart_rate",
            "perceived_effort",
        ),
    ),
    "uphill_strength_endurance": _SessionProfile(
        objective=(
            "Tenir un effort soutenu longtemps en montée, comme sur "
            "les grandes côtes d'un trail."
        ),
        coach_rationale=(
            "Les montées longues à intensité contrôlée habituent "
            "les jambes et le cœur à durer en côte."
        ),
        terrain_recommendation=(
            "Longue côte régulière (5 à 10 %) ou répétitions sur une "
            "même montée ; tapis incliné à défaut."
        ),
        main_description=(
            "Montées longues à effort soutenu mais tenable, en courant "
            "ou en marche active selon la pente."
        ),
        execution_advice=(
            "Partir prudemment : la dernière montée doit être aussi "
            "bonne que la première.",
            "Alterner course et marche active dès que la pente l'impose, "
            "comme en course.",
            "Utiliser les bâtons si tu comptes les prendre le jour J.",
        ),
        warnings=(
            "Ne pas transformer les descentes de récupération en "
            "effort : elles doivent rester faciles.",
        ),
        analysis_targets=(
            "duration",
            "elevation_gain",
            "heart_rate",
            "perceived_effort",
        ),
    ),
    "uphill_threshold": _SessionProfile(
        objective=(
            "Travailler le seuil en montée pour progresser sur "
            "les ascensions de course."
        ),
        coach_rationale=(
            "Le seuil en côte développe l'endurance à haute intensité "
            "avec moins de contraintes mécaniques que sur le plat."
        ),
        terrain_recommendation=(
            "Côte régulière et roulante (4 à 8 %), ou tapis incliné."
        ),
        main_description=(
            "Montées à intensité seuil : effort soutenu, respiration "
            "rythmée mais contrôlée."
        ),
        execution_advice=(
            "Se fier à la fréquence cardiaque et aux sensations, "
            "pas à l'allure.",
            "Récupérer en redescendant au trot.",
        ),
        warnings=(
            "Si l'effort devient maximal, ralentir : le seuil doit "
            "rester tenable.",
        ),
        analysis_targets=(
            "duration",
            "elevation_gain",
            "heart_rate",
            "perceived_effort",
        ),
    ),
    "downhill_specificity": _SessionProfile(
        objective=(
            "Apprendre à descendre vite et en sécurité, et préparer "
            "les muscles aux chocs des descentes."
        ),
        coach_rationale=(
            "Les descentes répétées renforcent les cuisses en "
            "excentrique et limitent les courbatures le jour de la course."
        ),
        terrain_recommendation=(
            "Sentier en descente modérée, peu technique au début ; "
            "remonter en marchant ou en trottinant."
        ),
        main_description=(
            "Descentes rapides et relâchées, remontées faciles pour "
            "récupérer."
        ),
        execution_advice=(
            "Regard loin devant, pas courts et rapides, bras écartés "
            "pour l'équilibre.",
            "Rester relâché : ne pas freiner en se penchant en arrière.",
        ),
        warnings=(
            "Arrêter les descentes rapides en cas de douleur au genou "
            "ou de perte de lucidité.",
            "Courbatures fréquentes les 48 h suivantes : c'est normal.",
        ),
        analysis_targets=(
            "duration",
            "elevation_loss",
            "heart_rate",
            "perceived_effort",
        ),
    ),
    "pre_race_activation": _SessionProfile(
        objective=(
            "Réveiller les jambes la veille ou l'avant-veille de "
            "la course sans se fatiguer."
        ),
        coach_rationale=(
            "Un footing court avec quelques accélérations garde "
            "le corps vif tout en préservant la fraîcheur."
        ),
        terrain_recommendation="Terrain plat et facile.",
        main_description=(
            "Footing facile puis quelques accélérations courtes et "
            "relâchées."
        ),
        execution_advice=(
            "Les accélérations sont rapides mais jamais à fond.",
            "Finir la séance avec l'envie d'en faire plus.",
        ),
        warnings=("Ne rien rajouter : la fraîcheur prime.",),
    ),
    "recovery": _SessionProfile(
        objective=(
            "Faciliter la récupération après une course ou un gros "
            "effort."
        ),
        coach_rationale=(
            "Un footing très lent active la circulation sans ajouter "
            "de fatigue."
        ),
        terrain_recommendation=(
            "Terrain plat et souple (chemin, herbe)."
        ),
        main_description=(
            "Course très facile, au ralenti, en respirant uniquement "
            "par le nez si possible."
        ),
        execution_advice=(
            "Aucune notion d'allure : seules les sensations comptent.",
            "Marcher si besoin, raccourcir si les jambes sont lourdes.",
        ),
        warnings=(
            "Une douleur persistante justifie un jour de repos complet.",
        ),
    ),
    "strength_core": _SessionProfile(
        objective=(
            "Renforcer la ceinture abdominale et lombaire pour mieux "
            "tenir la posture en fin de course."
        ),
        coach_rationale=(
            "Un tronc solide stabilise la foulée, surtout en descente "
            "et quand la fatigue arrive."
        ),
        terrain_recommendation="Tapis de sol, à la maison ou en salle.",
        main_description=(
            "Exercices de gainage prévus, en gardant le dos neutre."
        ),
        execution_advice=(
            "Respirer pendant les exercices : ne pas bloquer la "
            "respiration.",
            "Arrêter une série si la position se dégrade.",
        ),
        warnings=(
            "Une douleur lombaire n'est pas normale : réduire "
            "l'amplitude ou la durée.",
        ),
        analysis_targets=(
            "duration",
            "completion",
            "perceived_effort",
        ),
    ),
    "race_specific": _SessionProfile(
        objective=(
            "Répéter les conditions de la course : allure, terrain "
            "et alimentation."
        ),
        coach_rationale=(
            "S'entraîner à l'allure et sur le terrain de la course "
            "rend l'effort du jour J familier."
        ),
        terrain_recommendation=(
            "Terrain proche de celui de la course (dénivelé, sentier)."
        ),
        main_description=(
            "Effort à l'allure et dans les conditions visées pour "
            "la course."
        ),
        execution_advice=(
            "Tester le matériel et l'alimentation prévus pour "
            "la course.",
        ),
        warnings=(
            "Ne pas dépasser l'allure de course : ce n'est pas "
            "une compétition.",
        ),
        analysis_targets=(
            "duration",
            "distance",
            "elevation_gain",
            "heart_rate",
        ),
    ),
}


def _build_profiled(
    session: TrainingSession,
) -> SessionGuidance:
    """Fiche d'un type sans builder dédié, documenté ou non."""

    profile = _PROFILES.get(session.type)

    if profile is None:
        return _build_generic(session)

    return SessionGuidance(
        session_type=session.type,
        objective=profile.objective,
        coach_rationale=profile.coach_rationale,
        terrain_recommendation=profile.terrain_recommendation,
        preparation=profile.preparation,
        warmup=(),
        main_set=(
            _main_session_step(
                session,
                fallback_title=session.title,
                fallback_description=profile.main_description,
            ),
        ),
        cooldown=(),
        execution_advice=profile.execution_advice,
        warnings=profile.warnings,
        analysis_targets=profile.analysis_targets,
    )
