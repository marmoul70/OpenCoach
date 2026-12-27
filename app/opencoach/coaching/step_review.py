"""Débrief étape par étape : chaque partie de la séance face au programme (règles pures).

Échauffement, chaque répétition, chaque récupération, retour au calme : durée
ou distance, FC et allure, comparées à ce qui était prévu, comme le ferait un
coach qui relit la montre. Les tours de la montre servent quand ils suivent les
étapes (séance envoyée par OpenCoach) ; sinon les étapes sont découpées dans le
temps. Calculé à la lecture, rien n'est enregistré.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from statistics import mean

from opencoach.planning.sessions.watch_guidance import FEEL_GUIDED_SESSION_TYPES, pace_guided

# Tolérances d'un coach (la montre mesure à quelques pour cent près).
WORK_TIME_TOLERANCE = 0.06
WORK_TIME_SECONDS = 6
BLOCK_TIME_TOLERANCE = 0.15
BLOCK_TIME_SECONDS = 90
PACE_TOLERANCE = 0.03
HEART_RATE_MARGIN = 3
TINY_LAP_SECONDS = 30
TINY_LAP_METERS = 150
STEADY_SPREAD_SECONDS = 6
OVER_CEILING_MINUTES = 3

VERDICT_WORDS = {
    "short": "écourté",
    "long": "allongé",
    "high": "FC trop haute",
    "fast": "trop rapide",
    "slow": "trop lent",
    "missing": "pas fait",
}

KIND_LABELS = {
    "warmup": "Échauffement",
    "work": "Répétition",
    "recovery": "Récupération",
    "steady": "Corps de séance",
    "cooldown": "Retour au calme",
}


@dataclass(frozen=True, slots=True)
class PlannedStep:
    kind: str
    label: str
    seconds: int | None = None
    meters: int | None = None
    heart_rate: tuple[int, int] | None = None
    pace: tuple[float, float] | None = None  # (rapide, lente) en s/km
    guide: str = "hr"  # « pace », « hr » ou « feel »


@dataclass(frozen=True, slots=True)
class DoneStep:
    seconds: float
    meters: float | None = None
    average_heart_rate: float | None = None
    max_heart_rate: float | None = None
    # Minute (depuis le début de l'étape) où la FC passe durablement au-dessus de la cible.
    over_ceiling_minute: int | None = None


@dataclass(frozen=True, slots=True)
class StepRow:
    kind: str
    label: str
    planned: str
    done: str
    heart_rate: str | None
    pace: str | None
    # « ok », « fast », « slow », « high », « short », « long », « missing »
    verdict: str
    note: str | None = None
    planned_target: str | None = None


@dataclass(frozen=True, slots=True)
class StepReview:
    rows: tuple[StepRow, ...]
    summary: str
    source: str  # « laps » ou « time »
    planned_total: str = ""
    done_total: str = ""
    notes: tuple[str, ...] = field(default_factory=tuple)

    def to_dict(self) -> dict:
        return {
            "source": self.source,
            "summary": self.summary,
            "planned_total": self.planned_total,
            "done_total": self.done_total,
            "notes": list(self.notes),
            "rows": [
                {
                    "kind": row.kind,
                    "label": row.label,
                    "planned": row.planned,
                    "planned_target": row.planned_target,
                    "done": row.done,
                    "heart_rate": row.heart_rate,
                    "pace": row.pace,
                    "verdict": row.verdict,
                    "note": row.note,
                }
                for row in self.rows
            ],
        }


# --- Le programme -------------------------------------------------------------


def planned_steps(session_type: str, prescription: dict | None) -> list[PlannedStep]:
    """Les étapes prévues, dans l'ordre où la montre les a reçues."""

    if not isinstance(prescription, dict):
        return []
    blocks = [block for block in prescription.get("blocks") or [] if isinstance(block, dict)]
    structure = prescription.get("work_structure") if isinstance(prescription.get("work_structure"), dict) else {}
    work_targets = _targets(prescription.get("intensity"))
    recovery_targets = _targets(prescription.get("recovery_intensity"))
    feel = session_type in FEEL_GUIDED_SESSION_TYPES
    work_guide = "feel" if feel else ("pace" if pace_guided(session_type, prescription) else "hr")
    steps: list[PlannedStep] = []
    for block in blocks:
        phase = block.get("phase")
        targets = _targets(block.get("intensity")) or work_targets
        seconds = _block_seconds(block)
        if phase == "warmup":
            steps.append(PlannedStep("warmup", KIND_LABELS["warmup"], seconds, None, *targets, guide="hr"))
        elif phase == "cooldown":
            steps.append(PlannedStep("cooldown", KIND_LABELS["cooldown"], seconds, None, *targets, guide="hr"))
        elif phase == "main":
            intervals = structure.get("intervals") if structure.get("type") in ("intervals", "repeats") else None
            if intervals:
                steps.extend(_interval_steps(intervals, work_targets, recovery_targets, work_guide))
            else:
                meters = block.get("target_distance_meters")
                steps.append(PlannedStep(
                    "steady", KIND_LABELS["steady"], None if meters else seconds,
                    int(meters) if meters else None, *targets,
                    guide="feel" if feel else ("pace" if work_guide == "pace" else "hr"),
                ))
    return steps


def _interval_steps(intervals: list, work_targets, recovery_targets, guide: str) -> list[PlannedStep]:
    flat: list[tuple[dict, int]] = []
    for item in intervals:
        if isinstance(item, dict):
            flat.extend((item, index) for index in range(int(item.get("repetitions") or 1)))
    steps: list[PlannedStep] = []
    for position, (item, _) in enumerate(flat):
        number = position + 1
        seconds, meters = _amount(item.get("work_duration"), item.get("work_unit"), item.get("work_distance_meters"))
        steps.append(PlannedStep("work", f"Répétition {number}", seconds, meters, *work_targets, guide=guide))
        if position < len(flat) - 1:
            rest_seconds, rest_meters = _amount(
                item.get("recovery_duration"), item.get("recovery_unit"), item.get("recovery_distance_meters")
            )
            if rest_seconds or rest_meters:
                steps.append(PlannedStep(
                    "recovery", f"Récupération {number}", rest_seconds, rest_meters, *recovery_targets, guide="feel",
                ))
    return steps


def _amount(duration, unit, distance) -> tuple[int | None, int | None]:
    if distance:
        return None, int(distance)
    if not duration:
        return None, None
    unit = str(unit or "minutes")
    if unit.startswith("sec"):
        return int(duration), None
    if unit in ("meters", "m"):
        return None, int(duration)
    if unit in ("kilometers", "km"):
        return None, int(float(duration) * 1000)
    return int(round(float(duration) * 60)), None


def _block_seconds(block: dict) -> int | None:
    if block.get("target_duration_seconds"):
        return int(block["target_duration_seconds"])
    if block.get("duration_minutes"):
        return int(round(float(block["duration_minutes"]) * 60))
    return None


def _targets(intensity) -> tuple[tuple[int, int] | None, tuple[float, float] | None]:
    targets = intensity.get("targets") if isinstance(intensity, dict) else None
    heart_rate = pace = None
    for target in targets or ():
        if not isinstance(target, dict):
            continue
        if target.get("reference") == "heart_rate" and target.get("minimum") and target.get("maximum"):
            heart_rate = (int(target["minimum"]), int(target["maximum"]))
        fast, slow = target.get("pace_fastest_seconds_per_km"), target.get("pace_slowest_seconds_per_km")
        if fast and slow and pace is None:
            pace = (float(fast), float(slow))
    return heart_rate, pace


# --- La séance faite ------------------------------------------------------------


def match_laps(planned: list[PlannedStep], laps: list[DoneStep]) -> list[DoneStep] | None:
    """Un tour par étape (séance envoyée à la montre) ; None si la suite ne colle pas."""

    laps = list(laps)
    while laps and laps[-1].seconds < TINY_LAP_SECONDS and (laps[-1].meters or 0) < TINY_LAP_METERS:
        laps.pop()
    if len(laps) < 2 or len(laps) > len(planned):
        return None
    last = len(laps) - 1
    for index, (step, lap) in enumerate(zip(planned, laps)):
        # La dernière étape faite est souvent arrêtée à la main, plus tôt ou plus tard.
        if index == last and step.kind in ("cooldown", "steady"):
            continue
        if not _plausible(step, lap):
            return None
    return laps


def _plausible(step: PlannedStep, lap: DoneStep) -> bool:
    if step.meters:
        return lap.meters is not None and 0.5 * step.meters <= lap.meters <= 1.6 * step.meters
    if step.seconds:
        return 0.5 * step.seconds <= lap.seconds <= 1.8 * step.seconds + 60
    return True


def split_by_time(
    planned: list[PlannedStep],
    time: list[float],
    heart_rate: list[float | None],
    distance: list[float | None],
) -> list[DoneStep] | None:
    """Étapes découpées dans le temps, faute de tours par étape."""

    if not time or any(step.seconds is None and step.meters is None for step in planned):
        return None
    done: list[DoneStep] = []
    start = 0.0
    index = 0
    for position, step in enumerate(planned):
        last = position == len(planned) - 1
        if step.seconds:
            end = time[-1] if last else start + step.seconds
        else:
            origin = _value_at(distance, index) or 0
            end = time[-1]
            for j in range(index, len(time)):
                value = distance[j] if j < len(distance) else None
                if value is not None and value - origin >= (step.meters or 0) and not last:
                    end = time[j]
                    break
        points = [j for j in range(index, len(time)) if start <= time[j] <= end]
        if not points:
            break
        rates = [heart_rate[j] for j in points if j < len(heart_rate) and heart_rate[j]]
        first, final = _value_at(distance, points[0]), _value_at(distance, points[-1])
        done.append(DoneStep(
            seconds=time[points[-1]] - time[points[0]],
            meters=(final - first) if first is not None and final is not None else None,
            average_heart_rate=mean(rates) if rates else None,
            max_heart_rate=max(rates) if rates else None,
            over_ceiling_minute=_over_ceiling(step, [time[j] - start for j in points], [heart_rate[j] if j < len(heart_rate) else None for j in points]),
        ))
        index = points[-1]
        start = end
        if end >= time[-1]:
            break
    return done or None


def _value_at(values: list[float | None], index: int) -> float | None:
    return values[index] if 0 <= index < len(values) else None


def _over_ceiling(step: PlannedStep, offsets: list[float], rates: list[float | None]) -> int | None:
    """Minute où la FC dépasse la cible pendant plusieurs minutes d'affilée."""

    if step.heart_rate is None or step.kind not in ("steady", "warmup") or step.guide != "hr":
        return None
    ceiling = step.heart_rate[1] + HEART_RATE_MARGIN
    window = OVER_CEILING_MINUTES * 60
    run_start = None
    for offset, rate in zip(offsets, rates):
        if rate is not None and rate > ceiling:
            run_start = offset if run_start is None else run_start
            if offset - run_start >= window:
                return int(run_start // 60)
        elif rate is not None:
            run_start = None
    return None


# --- Le débrief ---------------------------------------------------------------


def review_steps(
    session_type: str,
    prescription: dict | None,
    laps: list[DoneStep],
    *,
    time: list[float] | None = None,
    heart_rate: list[float | None] | None = None,
    distance: list[float | None] | None = None,
) -> StepReview | None:
    planned = planned_steps(session_type, prescription)
    if len(planned) < 1:
        return None
    if len(planned) == 1 and planned[0].kind == "steady":
        planned = [replace(planned[0], label="La sortie")]
    done = match_laps(planned, laps) if len(planned) > 1 else None
    source = "laps"
    if done is None:
        done = split_by_time(planned, time or [], heart_rate or [], distance or [])
        source = "time"
    if not done:
        return None
    rows = [_row(step, step_done) for step, step_done in zip(planned, done)]
    extra: list[str] = []
    if source == "time":
        steady = [step for step in planned if step.kind == "steady"]
        if steady:
            extra = lap_notes(steady[0], laps)
    for step in planned[len(done):]:
        rows.append(StepRow(step.kind, step.label, _amount_text(step), "Pas faite", None, None, "missing", "Étape non faite.", _target_text(step)))
    planned_seconds = sum(step.seconds or 0 for step in planned)
    done_seconds = sum(step.seconds for step in done)
    done_meters = sum(step.meters or 0 for step in done)
    return StepReview(
        rows=tuple(rows),
        summary=_summary(planned, done, rows),
        source=source,
        planned_total=_clock(planned_seconds) if planned_seconds else "",
        done_total=_clock(done_seconds) + (f" · {_km(done_meters)}" if done_meters else ""),
        notes=tuple(extra),
    )


def _row(step: PlannedStep, done: DoneStep) -> StepRow:
    pace = _pace(done)
    heart = f"{round(done.average_heart_rate)} bpm" if done.average_heart_rate else None
    verdict, notes = _judge(step, done, pace)
    return StepRow(
        kind=step.kind,
        label=step.label,
        planned=_amount_text(step),
        planned_target=_target_text(step),
        done=_clock(done.seconds) + (f" · {_km(done.meters)}" if done.meters and done.meters >= 100 else ""),
        heart_rate=heart,
        pace=_pace_text(pace) if pace else None,
        verdict=verdict,
        note=" ".join(notes) or None,
    )


def _judge(step: PlannedStep, done: DoneStep, pace: float | None) -> tuple[str, list[str]]:
    """Verdict de l'étape (le plus grave d'abord) et toutes ses remarques."""

    found: list[tuple[str, str]] = []
    # 1. Durée ou distance.
    if step.kind == "work":
        if step.seconds and abs(done.seconds - step.seconds) > max(WORK_TIME_SECONDS, step.seconds * WORK_TIME_TOLERANCE):
            longer = done.seconds > step.seconds
            found.append(("long" if longer else "short", f"{_clock(done.seconds)} au lieu de {_clock(step.seconds)}."))
        elif step.meters and done.meters and abs(done.meters - step.meters) > step.meters * WORK_TIME_TOLERANCE:
            longer = done.meters > step.meters
            found.append(("long" if longer else "short", f"{_km(done.meters)} au lieu de {_km(step.meters)}."))
    elif step.seconds and step.kind != "recovery":
        gap = done.seconds - step.seconds
        if abs(gap) > max(BLOCK_TIME_SECONDS, step.seconds * BLOCK_TIME_TOLERANCE):
            word = "Écourté" if gap < 0 else "Allongé"
            found.append(("short" if gap < 0 else "long", f"{word} : {_clock(done.seconds)} au lieu de {_clock(step.seconds)}."))
    elif step.meters and done.meters and step.kind != "recovery":
        if abs(done.meters - step.meters) > step.meters * BLOCK_TIME_TOLERANCE:
            found.append(("short" if done.meters < step.meters else "long", f"{_km(done.meters)} au lieu de {_km(step.meters)}."))
    # 2. L'allure, quand c'est elle que la montre guide.
    if step.guide == "pace" and step.pace and pace:
        fast, slow = step.pace
        if pace < fast * (1 - PACE_TOLERANCE):
            found.append(("fast", f"Trop rapide : {_pace_text(pace)} pour {_pace_text(fast)}–{_pace_text(slow)}."))
        elif pace > slow * (1 + PACE_TOLERANCE):
            hot_heart = (
                step.heart_rate is not None and done.average_heart_rate is not None
                and done.average_heart_rate >= step.heart_rate[1]
            )
            tail = " La FC était déjà en haut de zone : l'allure était trop ambitieuse ce jour-là." if hot_heart else ""
            found.append(("slow", f"Trop lent : {_pace_text(pace)} pour {_pace_text(fast)}–{_pace_text(slow)}.{tail}"))
    # 3. La FC, quand c'est elle que la montre guide (plus doucement n'est jamais une faute).
    if step.guide == "hr" and step.heart_rate and done.average_heart_rate:
        if done.over_ceiling_minute is not None:
            found.append(("high", (
                f"Au-dessus de {step.heart_rate[1]} bpm à partir de la {done.over_ceiling_minute + 1}e minute : "
                "ralentis dès que la FC monte, quitte à marcher en côte."
            )))
        elif done.average_heart_rate > step.heart_rate[1] + HEART_RATE_MARGIN:
            found.append(("high", f"FC moyenne {round(done.average_heart_rate)} bpm, au-dessus de la cible ({step.heart_rate[1]} bpm max)."))
    if not found:
        return "ok", []
    order = ("short", "high", "fast", "slow", "long")
    verdict = min((kind for kind, _ in found), key=order.index)
    return verdict, [text for _, text in found]


def lap_notes(step: PlannedStep, laps: list[DoneStep]) -> list[str]:
    """Tours de la montre (kilomètres, boucles) au-dessus de la cible d'une sortie continue."""

    if step.heart_rate is None or step.guide != "hr" or len(laps) < 3:
        return []
    ceiling = step.heart_rate[1] + HEART_RATE_MARGIN
    above = [
        (index + 1, lap)
        for index, lap in enumerate(laps)
        if lap.average_heart_rate and lap.average_heart_rate > ceiling and lap.seconds >= 120
    ]
    if not above:
        return []
    kilometers = all(lap.meters and abs(lap.meters - 1000) < 30 for _, lap in above)
    unit = "Kilomètre" if kilometers else "Tour"
    numbers = [str(number) for number, _ in above]
    rates = [f"{round(lap.average_heart_rate)}" for _, lap in above]
    label = f"{unit}s {', '.join(numbers[:-1])} et {numbers[-1]}" if len(numbers) > 1 else f"{unit} {numbers[0]}"
    verb = "au-dessus" if len(numbers) > 1 else "au-dessus"
    return [f"{label} {verb} de ta zone ({' / '.join(rates)} bpm pour {step.heart_rate[1]} max)."]


def _summary(planned: list[PlannedStep], done: list[DoneStep], rows: list[StepRow]) -> str:
    parts: list[str] = []
    work = [row for row in rows if row.kind == "work"]
    work_done = [step for step, row in zip(done, rows) if row.kind == "work"]
    if work:
        in_target = sum(1 for row in work if row.verdict == "ok")
        planned_work = sum(1 for step in planned if step.kind == "work")
        if len(work) < planned_work and any(row.verdict == "missing" for row in work):
            parts.append(f"{sum(1 for row in work if row.verdict != 'missing')} répétitions faites sur {planned_work}.")
        if in_target == len(work):
            parts.append(f"Les {len(work)} répétitions sont dans la cible.")
        else:
            off = [row for row in work if row.verdict != "ok"]
            names = ", ".join(row.label.replace("Répétition ", "n° ") for row in off[:3])
            parts.append(f"{in_target} répétition{'s' if in_target > 1 else ''} sur {len(work)} dans la cible ; à revoir : {names}.")
        paces = [_pace(step) for step in work_done if _pace(step)]
        if len(paces) >= 3:
            spread = max(paces) - min(paces)
            if spread <= STEADY_SPREAD_SECONDS:
                parts.append("Très régulier d'une répétition à l'autre.")
            elif paces[0] < min(paces[1:]) - STEADY_SPREAD_SECONDS:
                parts.append("La première était la plus rapide : pars plus prudemment.")
            elif paces[-1] < min(paces[:-1]):
                parts.append("La dernière était la plus rapide : il restait de la marge.")
    blocks = [
        f"{row.label.lower()} ({VERDICT_WORDS[row.verdict]})"
        for row in rows
        if row.kind in ("warmup", "cooldown", "steady") and row.verdict != "ok"
    ]
    if blocks:
        parts.append(f"À revoir : {', '.join(blocks)}.")
    elif work and parts and all(row.verdict == "ok" for row in rows if row.kind != "work"):
        parts.append("Échauffement et retour au calme conformes.")
    if not parts:
        parts.append("Chaque partie de la séance est conforme au programme.")
    return " ".join(parts)


# --- Écriture -----------------------------------------------------------------


def _pace(done: DoneStep) -> float | None:
    if not done.meters or done.meters < 100 or not done.seconds:
        return None
    return done.seconds / done.meters * 1000


def _amount_text(step: PlannedStep) -> str:
    if step.meters:
        return _km(step.meters)
    if step.seconds:
        return _clock(step.seconds)
    return "—"


def _target_text(step: PlannedStep) -> str | None:
    if step.guide == "pace" and step.pace:
        return f"{_pace_text(step.pace[0])}–{_pace_text(step.pace[1])} /km"
    if step.guide == "hr" and step.heart_rate:
        if step.kind in ("warmup", "cooldown", "steady"):
            return f"< {step.heart_rate[1]} bpm"
        return f"{step.heart_rate[0]}–{step.heart_rate[1]} bpm"
    if step.kind == "recovery":
        return "Au ressenti"
    if step.guide == "feel":
        return "Au ressenti"
    return None


def _clock(seconds: float) -> str:
    total = int(round(seconds))
    if total < 60:
        return f"{total} s"
    if total < 3600:
        minutes, rest = divmod(total, 60)
        return f"{minutes} min {rest:02d}" if rest else f"{minutes} min"
    hours, rest = divmod(total // 60, 60)
    return f"{hours} h {rest:02d}"


def _km(meters: float) -> str:
    if meters < 1000:
        return f"{int(round(meters / 10) * 10)} m"
    return f"{meters / 1000:.2f} km".replace(".", ",")


def _pace_text(seconds_per_km: float) -> str:
    total = int(round(seconds_per_km))
    return f"{total // 60}:{total % 60:02d}"
