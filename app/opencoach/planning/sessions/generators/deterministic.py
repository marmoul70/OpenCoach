"""Générateur déterministe de séances OpenCoach."""

from __future__ import annotations

from opencoach.planning.sessions.duration.warmup import (
    COOLDOWN_MINUTES,
    WARMUP_MINUTES,
    has_warmup,
)
from opencoach.planning.sessions.variant_preferences import rotation, using_preferences
from math import ceil

from dataclasses import dataclass, replace

from opencoach.planning.course_terrain import (
    downhill_guidance,
    long_run_guidance,
    uphill_guidance,
)
from opencoach.planning.sessions.generator_port import (
    SessionGenerationRequest,
)
from opencoach.planning.sessions.generators.catalog import (
    SessionRecipe,
    get_session_recipe,
    validate_session_recipe_catalog,
)
from opencoach.planning.sessions.intent import (
    SessionIntentImportance,
)
from opencoach.planning.sessions.prescription.distance_target import (
    calculate_distance_repetition_target,
)
from opencoach.planning.sessions.prescription.intervals import (
    WorkStructure,
    build_work_structure,
)
from opencoach.planning.sessions.prescription.models import (
    IntensityRange,
    IntensityReference,
    SessionIntensityPrescription,
)
from opencoach.planning.sessions.prescription.physiological import (
    GENTLE_RUN_POLICY,
    build_intensity_prescription,
)
from opencoach.planning.sessions.proposal import (
    SessionBlock,
    SessionProposal,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
)
from opencoach.planning.stimulus.training import (
    TrainingModality,
    TrainingStimulus,
)


_DEFAULT_DURATION_BY_IMPORTANCE = {
    SessionIntentImportance.SUPPORT: 45,
    SessionIntentImportance.IMPORTANT: 60,
    SessionIntentImportance.KEY: 90,
}


@dataclass(frozen=True, slots=True)
class DeterministicSessionGenerator:
    """Transforme une intention planifiée en séance concrète.

    Le générateur ne modifie jamais :

    - le jour retenu ;
    - les stimuli demandés ;
    - les contraintes de durée ;
    - les modalités imposées.

    Il matérialise uniquement une intention déjà décidée par
    le moteur de planification OpenCoach.
    """

    def __post_init__(
        self,
    ) -> None:
        validate_session_recipe_catalog()

    def generate_session(
        self,
        *,
        request: SessionGenerationRequest,
    ) -> SessionProposal:
        """Séance concrète, avec les favoris / à éviter de l'athlète."""

        with using_preferences(request.variant_preferences):
            return self._generate_session(request=request)

    def _generate_session(
        self,
        *,
        request: SessionGenerationRequest,
    ) -> SessionProposal:
        """Génère une séance déterministe."""

        intent = request.slot.intent

        if request.run_walk_week is not None and intent.primary_stimulus in _RUN_WALK_STIMULI:
            return _run_walk_session(request)

        recipe = get_session_recipe(
            intent.primary_stimulus
        )

        duration = _resolve_duration(
            request
        )

        modality = _resolve_modality(
            request=request,
            recipe=recipe,
        )

        blocks, work_structure = (
            _build_session_content(
                request=request,
                duration_minutes=duration,
                recipe=recipe,
            )
        )

        intensity_prescription = (
            build_intensity_prescription(
                stimulus=(
                    intent.primary_stimulus
                ),
                physiology=(
                    request.physiology
                ),
                phase=request.phase,
                work_structure=work_structure,
                policy=_race_pace_policy(request),
            )
        )

        work_structure = (
            _enrich_distance_repetition_targets(
                work_structure=work_structure,
                intensity_prescription=(
                    intensity_prescription
                ),
                request=request,
            )
        )

        # Chaque phase reçoit sa propre prescription. Les phases de mise en
        # route et de récupération utilisent une cible facile, sans hériter
        # artificiellement de l'intensité du travail principal.
        easy_intensity = build_intensity_prescription(
            stimulus=TrainingStimulus.AEROBIC_EASY,
            physiology=request.physiology,
            policy=GENTLE_RUN_POLICY,
        )
        blocks = _with_elevation_target(
            blocks=blocks,
            request=request,
        )

        blocks = _with_long_run_variant(
            blocks=blocks,
            request=request,
            duration_minutes=duration,
        )

        blocks = _with_strides(blocks=blocks, request=request)

        blocks = tuple(
            replace(
                block,
                intensity_prescription=(
                    intensity_prescription
                    if block.phase == "main"
                    else easy_intensity
                ),
            )
            if block.phase in {"main", "warmup", "easy", "cooldown"}
            else block
            for block in blocks
        )

        return SessionProposal(
            title=_race_pace_title(request) or _session_title(recipe.title, request),
            modality=modality,
            duration_minutes=duration,
            covered_stimuli=(
                intent.stimuli
            ),
            blocks=blocks,
            objective=_course_objective(
                recipe.objective,
                request,
            ),
            intensity_prescription=(
                intensity_prescription
            ),
            recovery_intensity_prescription=easy_intensity,
            work_structure=(
                work_structure
            ),
            coach_notes=(
                _build_coach_notes(
                    request
                )
                + _fueling_guidance(
                    request=request,
                    duration_minutes=duration,
                )
            ),
        )


def _race_pace_wanted(request: SessionGenerationRequest) -> bool:
    return (
        request.slot.intent.primary_stimulus is TrainingStimulus.RACE_SPECIFIC
        and request.race_pace_seconds_per_km is not None
        and request.race_distance_km is not None
    )


def _race_pace_structure(request: SessionGenerationRequest, available_minutes: int) -> WorkStructure | None:
    """Blocs à l'allure du jour J (semi, marathon), sinon None."""

    if not _race_pace_wanted(request):
        return None
    from opencoach.planning.sessions import race_pace

    return race_pace.work_structure(
        distance_km=request.race_distance_km,
        pace=request.race_pace_seconds_per_km,
        available_minutes=available_minutes,
        phase_week_index=request.phase_week_index,
    )


def _race_pace_policy(request: SessionGenerationRequest):
    if not _race_pace_wanted(request):
        return None
    from opencoach.planning.sessions import race_pace

    vma = request.physiology.vma if request.physiology is not None else None
    vma_kmh = vma.value if vma is not None and vma.usable and vma.value else None
    return race_pace.intensity_policy(
        distance_km=request.race_distance_km, pace=request.race_pace_seconds_per_km, vma_kmh=vma_kmh,
    )


def _race_pace_title(request: SessionGenerationRequest) -> str | None:
    if not _race_pace_wanted(request):
        return None
    from opencoach.planning.sessions import race_pace

    return f"Allure {race_pace.label(request.race_distance_km)}"


# Sorties remplacées par la marche-course (« Partir de zéro »).
_RUN_WALK_STIMULI = {
    TrainingStimulus.RECOVERY,
    TrainingStimulus.AEROBIC_EASY,
    TrainingStimulus.AEROBIC_ENDURANCE,
    TrainingStimulus.LONG_ENDURANCE,
}


def _run_walk_session(request: SessionGenerationRequest) -> SessionProposal:
    """Alternance marche-course de la semaine : un seul bloc, marche sans cible."""

    from opencoach.planning.sessions import run_walk

    step = run_walk.step_for(request.run_walk_week or 1)
    structure = run_walk.work_structure(step)
    intensity = build_intensity_prescription(
        stimulus=TrainingStimulus.AEROBIC_EASY,
        physiology=request.physiology,
        phase=request.phase,
        work_structure=structure,
    )
    title = run_walk.title_for(step)
    return SessionProposal(
        title=title,
        modality=TrainingModality.RUNNING,
        duration_minutes=step.minutes,
        covered_stimuli=request.slot.intent.stimuli,
        blocks=(
            SessionBlock(
                name=title,
                description=structure.description,
                duration_minutes=step.minutes,
                phase="main",
                intensity_prescription=intensity,
            ),
        ),
        objective=(
            "Habituer ton corps à courir, en douceur : la marche fait partie de la séance, "
            "elle n’est pas un échec. Semaine après semaine, la course s’allonge."
        ),
        intensity_prescription=intensity,
        # La marche se fait au ressenti : aucune cible, la montre ne sonne pas.
        recovery_intensity_prescription=SessionIntensityPrescription(
            stimulus=TrainingStimulus.RECOVERY,
            primary_target=IntensityRange(
                reference=IntensityReference.RPE, minimum=1, maximum=2, unit="RPE", label="Marche active",
            ),
            guidance=("Marche d’un bon pas, en respirant tranquillement.",),
        ),
        work_structure=structure,
        coach_notes=(
            "Si une séance a été trop dure, refais la même la fois suivante avant de passer à la suite.",
        ),
    )


def _enrich_distance_repetition_targets(
    *,
    work_structure: WorkStructure,
    intensity_prescription: SessionIntensityPrescription,
    request: SessionGenerationRequest,
) -> WorkStructure:
    """Individualise les répétitions métriques à partir de la VMA.

    Aucun chrono n'est produit lorsque la VMA n'est pas utilisable
    ou lorsque la séance ne possède pas de cible en pourcentage de VMA.
    """

    if not work_structure.intervals:
        return work_structure

    physiology = request.physiology

    if physiology is None:
        return work_structure

    vma_metric = physiology.vma

    if (
        not vma_metric.usable
        or vma_metric.value is None
        or vma_metric.value <= 0
    ):
        return work_structure

    vma_target = (
        intensity_prescription.target_for(
            IntensityReference.VMA_PERCENT
        )
    )

    if vma_target is None:
        return work_structure

    enriched_intervals = []

    changed = False

    for interval in work_structure.intervals:
        distance_meters = (
            interval.work_distance_meters
        )

        if distance_meters is None:
            enriched_intervals.append(
                interval
            )
            continue

        repetition_target = (
            calculate_distance_repetition_target(
                distance_meters=distance_meters,
                vma_kmh=vma_metric.value,
                vma_percent_min=(
                    vma_target.minimum
                ),
                vma_percent_max=(
                    vma_target.maximum
                ),
            )
        )

        enriched_intervals.append(
            replace(
                interval,
                repetition_target=(
                    repetition_target
                ),
            )
        )

        changed = True

    if not changed:
        return work_structure

    return replace(
        work_structure,
        intervals=tuple(
            enriched_intervals
        ),
    )


def _resolve_duration(
    request: SessionGenerationRequest,
) -> int:
    """Choisit une durée déterministe compatible avec le créneau."""

    intent = request.slot.intent

    if request.planned_duration_minutes is not None:
        duration = request.planned_duration_minutes

        minimum = intent.duration_min_minutes
        maximum = intent.duration_max_minutes
        available = (
            request.slot.duration_available_minutes
        )

        if (
            minimum is not None
            and duration < minimum
        ):
            raise ValueError(
                "La durée planifiée est inférieure "
                "à la durée minimale de l'intention."
            )

        if (
            maximum is not None
            and duration > maximum
        ):
            raise ValueError(
                "La durée planifiée dépasse "
                "la durée maximale de l'intention."
            )

        if (
            available is not None
            and duration > available
        ):
            raise ValueError(
                "La durée planifiée dépasse "
                "la disponibilité du créneau."
            )

        return duration

    minimum = (
        intent.duration_min_minutes
    )

    maximum = (
        intent.duration_max_minutes
    )

    available = (
        request.slot.duration_available_minutes
    )

    if (
        minimum is not None
        and maximum is not None
    ):
        duration = _round_to_five(
            (
                minimum
                + maximum
            )
            / 2
        )

    elif minimum is not None:
        duration = minimum

    elif maximum is not None:
        default_duration = (
            _DEFAULT_DURATION_BY_IMPORTANCE[
                intent.importance
            ]
        )

        duration = min(
            default_duration,
            maximum,
        )

    else:
        duration = (
            _DEFAULT_DURATION_BY_IMPORTANCE[
                intent.importance
            ]
        )

    if available is not None:
        duration = min(
            duration,
            available,
        )

    if (
        minimum is not None
        and duration < minimum
    ):
        raise ValueError(
            "La durée disponible est incompatible "
            "avec la durée minimale de l'intention."
        )

    if (
        maximum is not None
        and duration > maximum
    ):
        raise ValueError(
            "La durée calculée dépasse la durée "
            "maximale de l'intention."
        )

    return duration


def _resolve_modality(
    *,
    request: SessionGenerationRequest,
    recipe: SessionRecipe,
) -> TrainingModality:
    """Choisit la modalité sans violer l'intention."""

    intent = request.slot.intent

    if intent.required_modalities:
        return intent.required_modalities[
            0
        ]

    if intent.preferred_modalities:
        return intent.preferred_modalities[
            0
        ]

    return recipe.default_modality


# En dessous, le reliquat rejoint le retour au calme.
_MIN_EASY_COMPLEMENT_MINUTES = 5


def _build_session_content(
    *,
    request: SessionGenerationRequest,
    duration_minutes: int,
    recipe: SessionRecipe,
) -> tuple[
    tuple[
        SessionBlock,
        ...,
    ],
    WorkStructure,
]:
    """Construit les blocs et la structure du travail principal."""

    stimulus = (
        request.slot.intent.primary_stimulus
    )

    # Récupération et endurance facile : un seul bloc, sans échauffement ni
    # retour au calme, toute la sortie est déjà facile.
    if stimulus in {
        TrainingStimulus.RECOVERY,
        TrainingStimulus.AEROBIC_EASY,
    }:
        work_structure = (
            build_work_structure(
                stimulus=stimulus,
                phase=request.phase,
                phase_week_index=(
                    request.phase_week_index
                ),
                available_minutes=(
                    duration_minutes
                ),
            )
        )

        return (
            (
                SessionBlock(
                    name=(
                        recipe.main_block_name
                    ),
                    description=(
                        _merge_descriptions(
                            recipe.main_block_description,
                            work_structure.description,
                        )
                    ),
                    duration_minutes=(
                        duration_minutes
                    ),
                    phase="main",
                ),
            ),
            work_structure,
        )

    warmup, main_available, cooldown = (
        _split_duration(
            duration_minutes,
            stimulus,
        )
    )

    terrain = request.course_terrain
    work_structure = (
        _race_pace_structure(request, main_available)
        or build_work_structure(
            stimulus=stimulus,
            phase=request.phase,
            phase_week_index=(
                request.phase_week_index
            ),
            available_minutes=(
                main_available
            ),
            long_climbs=terrain is not None and terrain.long_climbs,
            long_descents=terrain is not None and terrain.long_descents,
        )
    )

    blocks: list[
        SessionBlock
    ] = []

    if warmup > 0:
        blocks.append(
            SessionBlock(
                name="Échauffement",
                description=(
                    recipe.warmup_description
                ),
                duration_minutes=warmup,
                phase="warmup",
            )
        )

    blocks.append(
        SessionBlock(
            name=recipe.main_block_name,
            description=(
                _merge_descriptions(
                    recipe.main_block_description,
                    work_structure.description,
                )
            ),
            duration_minutes=ceil(
                work_structure.planned_minutes
            ),
            phase="main",
        )
    )

    planned_main_minutes = ceil(
        work_structure.planned_minutes
    )

    remaining_main_minutes = (
        main_available
        - planned_main_minutes
)

    if 0 < remaining_main_minutes < _MIN_EASY_COMPLEMENT_MINUTES:
        # Une ou deux minutes de footing à part n'ont pas de sens.
        cooldown += remaining_main_minutes
        remaining_main_minutes = 0

    if remaining_main_minutes > 0:
        blocks.append(
            SessionBlock(
                name="Footing facile",
                description=(
                    "Course facile en endurance fondamentale "
                    "pour compléter la séance, sans ajouter "
                    "d'intensité."
                ),
                duration_minutes=(
                    remaining_main_minutes
                ),
                phase="easy",
            )
        )

    if cooldown > 0:
        blocks.append(
            SessionBlock(
                name="Retour au calme",
                description=(
                    recipe.cooldown_description
                ),
                duration_minutes=cooldown,
                phase="cooldown",
            )
        )

    return (
        tuple(
            blocks
        ),
        work_structure,
    )


def _split_duration(
    duration_minutes: int,
    stimulus: TrainingStimulus,
) -> tuple[
    int,
    int,
    int,
]:
    """Découpe une durée en échauffement, corps et retour au calme."""

    if has_warmup(stimulus):
        # Minimums de l'athlète : la durée de la séance a été prévue pour.
        warmup = WARMUP_MINUTES
        cooldown = COOLDOWN_MINUTES if duration_minutes < 120 else 15

    elif duration_minutes < 30:
        return (
            0,
            duration_minutes,
            0,
        )

    elif duration_minutes < 60:
        warmup = 10
        cooldown = 5

    elif duration_minutes < 120:
        warmup = 15
        cooldown = 10

    else:
        warmup = 20
        cooldown = 15

    main = (
        duration_minutes
        - warmup
        - cooldown
    )

    if main <= 0:
        raise ValueError(
            "La durée de séance est insuffisante "
            "pour construire les blocs."
        )

    return (
        warmup,
        main,
        cooldown,
    )


def _merge_descriptions(
    general: str,
    specific: str,
) -> str:
    """Combine la recette générique et la structure concrète."""

    return (
        f"{general} "
        f"Structure : {specific}"
    )


def _elevation_target_meters(
    request: SessionGenerationRequest,
) -> int | None:
    value = request.target_elevation_gain_m
    if (
        value is None
        or value <= 0
        or request.slot.intent.primary_stimulus
        not in (TrainingStimulus.LONG_ENDURANCE, TrainingStimulus.AEROBIC_EASY)
    ):
        return None
    if request.slot.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY:
        # Un footing reste facile : D+ borné par sa vraie durée.
        from opencoach.planning.readiness.weekly_vertical import (
            EASY_RUN_MAX_M_PER_MINUTE,
            MIN_EASY_RUN_ELEVATION_M,
        )

        if request.planned_duration_minutes:
            cap = request.planned_duration_minutes * EASY_RUN_MAX_M_PER_MINUTE
            value = min(value, int(cap // 50) * 50)
        if value < MIN_EASY_RUN_ELEVATION_M:
            return None
    return int(round(value))


def _with_elevation_target(
    *,
    blocks: tuple[SessionBlock, ...],
    request: SessionGenerationRequest,
) -> tuple[SessionBlock, ...]:
    """Ajoute le D+ conseillé au bloc principal d'une sortie longue."""

    target = _elevation_target_meters(request)
    if target is None:
        return blocks

    updated: list[SessionBlock] = []
    assigned = False
    for block in blocks:
        if not assigned and block.phase == "main":
            block = replace(
                block,
                target_elevation_gain_meters=target,
                description=(
                    f"{block.description} Parcours vallonné, "
                    f"environ {target} m de D+."
                ),
            )
            assigned = True
        updated.append(block)
    return tuple(updated)


# Variantes de sortie longue : la forme change d'une semaine à l'autre
# selon la phase, la structure exportée reste un effort continu.
_LONG_RUN_VARIANTS = {
    TrainingPhase.FOUNDATION: (
        "Allure régulière et facile.",
    ),
    TrainingPhase.BASE: (
        "Allure régulière et facile.",
        "Fin progressive : 15 dernières min en endurance active.",
        "Sur sentier vallonné, marche active dans les fortes pentes.",
        "6 × 20 s d'accélérations souples dans la dernière demi-heure.",
    ),
    TrainingPhase.BUILD: (
        "Fin progressive : 20 dernières min en endurance active.",
        "3 × 10 min de montée régulière en endurance active, récup 5 min facile, après 30 min faciles.",
        "Allure régulière, travaille ton ravitaillement.",
        "2 × 15 min au seuil 1 (SV1), récup 5 min facile, au milieu de la sortie.",
        "Négatif : seconde moitié un peu plus rapide que la première.",
        "3 × 12 min au seuil 1 (SV1) sur terrain roulant, récup 4 min en trottinant, après 30 min faciles.",
    ),
    TrainingPhase.SPECIFIC: (
        "3 × 15 min à l'effort du jour J, surtout en montée, récup 5 min facile, après 30 min faciles.",
        "2 × 20 min au seuil 1 (SV1) sur terrain roulant, récup 5 min en trottinant, après 30 min faciles.",
        "Répétition générale : matériel et ravitaillement de course.",
        "30 dernières min à l'effort du jour J.",
        "Descentes à l'allure du jour J, montées en marche rapide aux bâtons.",
        "Sortie sur un parcours proche de la course (terrain, pentes).",
    ),
}

_LONG_RUN_VARIANT_MINIMUM_MINUTES = 75

# Week-end choc : deux sorties longues de suite.
_WEEKEND_SHOCK_VARIANTS = {
    1: "Week-end choc, jour 1 : allure facile et régulière, garde de la réserve pour demain.",
    2: (
        "Week-end choc, jour 2 : sur jambes fatiguées, allure facile, marche "
        "en montée ; mange et bois comme en course."
    ),
}


def long_run_variant_in(description: str) -> str | None:
    """Forme de la sortie longue écrite dans la description de son bloc."""

    known = (
        *(text for texts in _LONG_RUN_VARIANTS.values() for text in texts),
        *_WEEKEND_SHOCK_VARIANTS.values(),
    )
    return next((text for text in known if text in description), None)


def _session_title(default: str, request: SessionGenerationRequest) -> str:
    """Titre de la séance : variante de la semaine quand il y en a une."""

    stimulus = request.slot.intent.primary_stimulus
    if stimulus is TrainingStimulus.STRENGTH_CORE:
        from opencoach.planning.sessions.prescription.strength import (
            CORE_SESSION_TITLES,
            core_session_focus,
        )

        return CORE_SESSION_TITLES[
            core_session_focus(request.phase, request.phase_week_index)
        ]
    shock_day = getattr(request.slot, "weekend_shock_day", None)
    if stimulus is TrainingStimulus.LONG_ENDURANCE and shock_day:
        return f"Week-end choc · jour {shock_day}"
    return default


def _active_endurance_target(
    variant: str,
    request: SessionGenerationRequest,
) -> str:
    """FC et allure des blocs en endurance active d'une sortie longue."""

    if "seuil 1" not in variant and "endurance active" not in variant:
        return ""
    intensity = build_intensity_prescription(
        stimulus=TrainingStimulus.AEROBIC_ENDURANCE,
        physiology=request.physiology,
    )
    parts = []
    for target in intensity.targets:
        if target.unit == "bpm":
            parts.append(f"{target.minimum:g}–{target.maximum:g} bpm")
        elif (
            target.pace_fastest_seconds_per_km
            and target.pace_slowest_seconds_per_km
            # En montée, l'allure ne veut rien dire.
            and "montée" not in variant
        ):
            fast, slow = (
                f"{int(round(value)) // 60}:{int(round(value)) % 60:02d}"
                for value in (
                    target.pace_fastest_seconds_per_km,
                    target.pace_slowest_seconds_per_km,
                )
            )
            parts.append(f"{fast}–{slow} /km")
    return f" Cible de ces minutes : {', '.join(parts)}." if parts else ""


STRIDES_TEXT = (
    "Pour finir : 6 lignes droites de 20 s en accélérant progressivement "
    "jusqu'à une allure rapide mais relâchée, retour en marchant."
)


def _with_strides(
    *,
    blocks: tuple[SessionBlock, ...],
    request: SessionGenerationRequest,
) -> tuple[SessionBlock, ...]:
    """Lignes droites en fin de footing : foulée et économie de course."""

    if (
        request.slot.intent.primary_stimulus is not TrainingStimulus.AEROBIC_EASY
        or not getattr(request.slot, "strides", False)
    ):
        return blocks
    updated: list[SessionBlock] = []
    assigned = False
    for block in blocks:
        if not assigned and block.phase == "main":
            block = replace(block, description=f"{block.description} {STRIDES_TEXT}")
            assigned = True
        updated.append(block)
    return tuple(updated)


def _with_long_run_variant(
    *,
    blocks: tuple[SessionBlock, ...],
    request: SessionGenerationRequest,
    duration_minutes: int,
) -> tuple[SessionBlock, ...]:
    """Précise la forme de la sortie longue de la semaine."""

    if request.slot.intent.primary_stimulus is not TrainingStimulus.LONG_ENDURANCE:
        return blocks

    shock_day = getattr(request.slot, "weekend_shock_day", None)
    if shock_day:
        variant = _WEEKEND_SHOCK_VARIANTS[shock_day]
    else:
        if duration_minutes < _LONG_RUN_VARIANT_MINIMUM_MINUTES:
            return blocks
        variants = rotation(_LONG_RUN_VARIANTS.get(request.phase) or (), lambda text: text)
        if not variants:
            return blocks
        variant = variants[(request.phase_week_index - 1) % len(variants)]

    variant += _active_endurance_target(variant, request)

    updated: list[SessionBlock] = []
    assigned = False
    for block in blocks:
        if not assigned and block.phase == "main":
            block = replace(
                block,
                description=f"{block.description} {variant}",
            )
            assigned = True
        updated.append(block)
    return tuple(updated)


def _fueling_guidance(
    *,
    request: SessionGenerationRequest,
    duration_minutes: int,
) -> tuple[str, ...]:
    """Conseils d'hydratation et de ravitaillement des sorties longues."""

    if (
        request.slot.intent.primary_stimulus
        is not TrainingStimulus.LONG_ENDURANCE
        or duration_minutes < 90
    ):
        return ()

    if duration_minutes >= 150:
        return (
            "Ravitaillement : 500–750 ml/h avec du sel (plus s'il fait chaud), "
            "des glucides dès la 1re heure, un peu plus à chaque sortie longue "
            "(ton repère du jour est dans « Avant de partir ») ; teste ton "
            "ravitaillement de course.",
        )
    return (
        "Ravitaillement : 400–600 ml/h, 30–60 g de glucides/h après 1 h.",
    )


_UPHILL_STIMULI = frozenset({
    TrainingStimulus.UPHILL_THRESHOLD,
    TrainingStimulus.UPHILL_STRENGTH,
    TrainingStimulus.UPHILL_STRENGTH_ENDURANCE,
})


def _course_objective(
    objective: str,
    request: SessionGenerationRequest,
) -> str:
    """Objectif complété par le relief de la course visée."""

    terrain = request.course_terrain
    stimulus = request.slot.intent.primary_stimulus
    if stimulus is TrainingStimulus.LONG_ENDURANCE:
        guidance = long_run_guidance(terrain, rehearsal=request.long_run_rehearsal)
        return f"{objective} {guidance}" if guidance else objective
    if terrain is None:
        return objective
    if stimulus in _UPHILL_STIMULI:
        guidance = uphill_guidance(terrain)
    elif stimulus is TrainingStimulus.THRESHOLD:
        guidance = (
            "Sur terrain plat ou roulant, en courant tout le temps : c'est ce "
            "qui te fait tenir l'allure entre les montées."
        )
    elif stimulus is TrainingStimulus.DOWNHILL_SPECIFICITY:
        guidance = downhill_guidance(terrain)
    else:
        guidance = None
    return f"{objective} {guidance}" if guidance else objective


def _build_coach_notes(
    request: SessionGenerationRequest,
) -> tuple[
    str,
    ...,
]:
    """Construit les notes explicatives de génération."""

    notes = [
        (
            "Séance générée de manière déterministe "
            "par le moteur Python OpenCoach."
        ),
        (
            "Phase d'entraînement : "
            f"{request.phase.value}."
        ),
    ]

    if (
        request.physiology is None
    ):
        notes.append(
            (
                "Prescription physiologique limitée : "
                "les données de calibration ne sont "
                "pas disponibles."
            )
        )

    if request.slot.notes:
        notes.append(
            request.slot.notes
        )

    notes.extend(
        _build_secondary_stimulus_guidance(request)
    )

    return tuple(
        notes
    )


def _round_to_five(
    value: float,
) -> int:
    """Arrondit une durée au multiple de cinq le plus proche."""

    return max(
        5,
        int(
            5
            * round(
                value / 5
            )
        ),
    )


def _build_secondary_stimulus_guidance(
    request: SessionGenerationRequest,
) -> tuple[str, ...]:
    """Rend explicites tous les stimuli secondaires de l'intention.

    Ces consignes restent qualitatives lorsque le parcours, le matériel ou
    la prescription ne fournit pas de cible chiffrée fiable. Elles ne créent
    ni répétition, ni durée, ni distance, ni dénivelé supplémentaires.
    """
    guidance_by_stimulus = {
        TrainingStimulus.AEROBIC_EASY: (
            "Stimulus complémentaire — endurance facile : conserver une "
            "respiration confortable et une allure permettant de parler "
            "sans difficulté."
        ),
        TrainingStimulus.AEROBIC_ENDURANCE: (
            "Stimulus complémentaire — endurance aérobie : maintenir un "
            "effort régulier et maîtrisé, sans accélération non prescrite."
        ),
        TrainingStimulus.THRESHOLD: (
            "Stimulus complémentaire — seuil : rechercher un effort soutenu "
            "mais contrôlé et respecter la cible d'intensité prescrite."
        ),
        TrainingStimulus.SPEED_DEVELOPMENT: (
            "Stimulus complémentaire — vitesse : privilégier la qualité "
            "gestuelle et la régularité des fractions déjà prévues, avec "
            "une récupération suffisante."
        ),
        TrainingStimulus.VO2MAX: (
            "Stimulus complémentaire — puissance aérobie : réaliser les "
            "fractions prévues à intensité maîtrisée et préserver la qualité "
            "de course jusqu'à la dernière répétition."
        ),
        TrainingStimulus.UPHILL_STRENGTH: (
            "Stimulus complémentaire — montée : sur les côtes naturelles "
            "du parcours, privilégier une foulée dynamique, des appuis "
            "efficaces et une intensité maîtrisée."
        ),
        TrainingStimulus.UPHILL_STRENGTH_ENDURANCE: (
            "Stimulus complémentaire — force-endurance en côte : intégrer "
            "les montées disponibles en conservant une posture stable et "
            "une poussée régulière, sans ajouter de cible de D+ non prescrite."
        ),
        TrainingStimulus.UPHILL_THRESHOLD: (
            "Stimulus complémentaire — seuil en montée : maintenir un effort "
            "régulier dans les côtes et piloter l'effort par les sensations "
            "ou la fréquence cardiaque plutôt que par l'allure."
        ),
        TrainingStimulus.DOWNHILL_SPECIFICITY: (
            "Stimulus complémentaire — descente : travailler le contrôle "
            "des appuis, la cadence et le relâchement sur des portions "
            "adaptées et sûres."
        ),
        TrainingStimulus.LONG_ENDURANCE: (
            "Stimulus complémentaire — endurance longue : privilégier la "
            "régularité, adapter l'effort au relief et appliquer la stratégie "
            "d'alimentation prévue."
        ),
        TrainingStimulus.RACE_SPECIFIC: (
            "Stimulus complémentaire — spécificité course : choisir un "
            "terrain cohérent avec les contraintes connues de l'objectif. "
            "Aucune distance ni cible de D+ supplémentaire n'est supposée."
        ),
        TrainingStimulus.STRENGTH_LOWER_BODY: (
            "Stimulus complémentaire — membres inférieurs : intégrer le "
            "travail de force prévu dans la séance en conservant une "
            "exécution contrôlée."
        ),
        TrainingStimulus.STRENGTH_CORE: (
            "Stimulus complémentaire — tronc : intégrer le travail de "
            "gainage et de stabilité prévu dans la séance, sans dépasser "
            "le temps alloué."
        ),
        TrainingStimulus.RECOVERY: (
            "Stimulus complémentaire — récupération : rester très facile, "
            "éviter toute recherche de performance et terminer avec une "
            "sensation de fraîcheur."
        ),
        TrainingStimulus.PRE_RACE_ACTIVATION: (
            "Stimulus complémentaire — activation pré-course : conserver "
            "une charge globale faible, réaliser uniquement les accélérations "
            "déjà prévues et terminer frais."
        ),
    }

    if _elevation_target_meters(request) is not None:
        # Le D+ est désormais prescrit : la mention contraire disparaît.
        guidance_by_stimulus[TrainingStimulus.RACE_SPECIFIC] = (
            "Stimulus complémentaire — spécificité course : choisir un "
            "terrain cohérent avec les contraintes connues de l'objectif."
        )

    return tuple(
        guidance_by_stimulus[stimulus]
        for stimulus in request.slot.intent.secondary_stimuli
        if stimulus in guidance_by_stimulus
    )
