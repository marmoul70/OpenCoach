"""Allure de chaque répétition face à l'allure prescrite.

Séances à allure imposée seulement (seuil 1, seuil, VMA, vitesse) : en
côte et en descente, l'allure dépend de la pente. Règles déterministes.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass

from opencoach.models import ActivityDetail, ActivityInterval, TrainingSession
from opencoach.training.session_execution.intensity import heart_rate_target
from opencoach.training.session_execution.interval_prescription import (
    parse_structured_session_prescription,
)
from opencoach.training.session_execution.lap_alignment import (
    align_laps,
    lap_seconds,
)

# Précision d'un GPS : moins bonne sur une fraction courte.
_MARGIN_SECONDS = 2
_SHORT_MARGIN_SECONDS = 5
_SHORT_REPETITION_SECONDS = 90
# En dessous, l'allure à plat n'apporte rien.
_RELIEF_SECONDS = 5
_HEAT_SHARES = ((28, 0.04), (24, 0.02))
_FADE_SECONDS = 8
# Écart au-delà duquel ce n'était plus le travail prévu.
_CLEAR_MISS_SECONDS = 8

IN, SLOW, FAST = "in", "slow", "fast"


@dataclass(frozen=True, slots=True)
class RepetitionPace:
    number: int
    seconds: int
    distance_m: int
    pace: int  # s/km mesurées
    flat_pace: int | None  # équivalent à plat, si le relief compte
    heart_rate: int | None
    status: str
    gap: int  # s/km hors de la cible, signées ; 0 si dans la cible


@dataclass(frozen=True, slots=True)
class RepetitionReview:
    fastest: int
    slowest: int
    rows: tuple[RepetitionPace, ...]
    summary: str
    advice: str
    # Vrai si l'allure ET la FC disent que l'effort n'était pas le bon.
    missed: bool = False

    def to_dict(self) -> dict:
        return {
            "fastest": self.fastest,
            "slowest": self.slowest,
            "rows": [asdict(row) for row in self.rows],
            "summary": self.summary,
        }


def review_repetitions(
    session: TrainingSession,
    detail: ActivityDetail | None,
    *,
    temperature_c: float | None = None,
) -> RepetitionReview | None:
    target = _pace_target(session)
    if target is None or detail is None:
        return None
    structure = parse_structured_session_prescription(session)
    if structure is None:
        return None
    laps = align_laps(detail, structure.interval_sets)
    fastest, slowest = target
    share = next(
        (value for limit, value in _HEAT_SHARES if (temperature_c or 0) >= limit), 0.0
    )
    heat = round(slowest * share)
    rows = tuple(
        row
        for number, lap in enumerate(laps, start=1)
        if (row := _row(number, lap, detail, fastest, slowest + heat)) is not None
    )
    if len(rows) < 2:
        return None

    zone = heart_rate_target(session)
    rates = [row.heart_rate for row in rows if row.heart_rate]
    rate = sum(rates) / len(rates) if rates and zone else None
    effort = None
    if rate is not None:
        effort = FAST if rate > zone[1] + 2 else SLOW if rate < zone[0] - 5 else IN

    return RepetitionReview(
        fastest=fastest,
        slowest=slowest,
        rows=rows,
        summary=_summary(rows, heat),
        advice=_advice(rows, fastest, slowest, effort),
        missed=_missed(rows, effort),
    )


def _pace_target(session: TrainingSession) -> tuple[int, int] | None:
    intensity = (session.prescription or {}).get("intensity")
    targets = intensity.get("targets") if isinstance(intensity, dict) else None
    for target in targets or ():
        if not isinstance(target, dict) or target.get("reference") != "vma_percent":
            continue
        pace = (target.get("derived") or {}).get("pace_seconds_per_km") or {}
        if pace.get("fastest") and pace.get("slowest"):
            return round(pace["fastest"]), round(pace["slowest"])
    return None


def _row(
    number: int,
    lap: ActivityInterval,
    detail: ActivityDetail,
    fastest: int,
    slowest: int,
) -> RepetitionPace | None:
    seconds = lap_seconds(lap)
    if not lap.distance_m or seconds <= 0:
        return None
    pace = seconds / lap.distance_m * 1000
    flat = _flat_pace(pace, lap, detail)
    judged = flat or pace
    margin = (
        _SHORT_MARGIN_SECONDS
        if seconds < _SHORT_REPETITION_SECONDS
        else _MARGIN_SECONDS
    )
    gap = 0
    if judged < fastest - margin:
        gap = round(judged - fastest)
    elif judged > slowest + margin:
        gap = round(judged - slowest)
    return RepetitionPace(
        number=number,
        seconds=round(seconds),
        distance_m=round(lap.distance_m),
        pace=round(pace),
        flat_pace=round(flat) if flat else None,
        heart_rate=round(lap.average_heart_rate) if lap.average_heart_rate else None,
        status=FAST if gap < 0 else SLOW if gap > 0 else IN,
        gap=gap,
    )


def _flat_pace(
    pace: float,
    lap: ActivityInterval,
    detail: ActivityDetail,
) -> float | None:
    """Allure à effort égal sur le plat ; None si le relief ne change rien."""

    adjusted = detail.streams.grade_adjusted_speed
    raw = detail.streams.velocity_smooth
    if adjusted is None or raw is None:
        return None
    pairs = [
        (flat, speed)
        for flat, speed in zip(
            adjusted.data[lap.start_index:lap.end_index + 1],
            raw.data[lap.start_index:lap.end_index + 1],
            strict=False,
        )
        if flat and speed
    ]
    if len(pairs) < 10:
        return None
    flat = pace * sum(speed for _, speed in pairs) / sum(value for value, _ in pairs)
    return flat if abs(flat - pace) >= _RELIEF_SECONDS else None


def _summary(rows: tuple[RepetitionPace, ...], heat: int) -> str:
    total = len(rows)
    count = {key: sum(row.status == key for row in rows) for key in (IN, SLOW, FAST)}
    if count[IN] == total:
        text = f"Tes {total} répétitions sont dans la cible."
    else:
        parts = [f"{count[IN]} répétition{'s' if count[IN] > 1 else ''} sur {total} dans la cible"]
        if count[FAST]:
            parts.append(f"{count[FAST]} trop rapide{'s' if count[FAST] > 1 else ''}")
        if count[SLOW]:
            parts.append(f"{count[SLOW]} trop lente{'s' if count[SLOW] > 1 else ''}")
        text = ", ".join(parts) + "."
    if any(row.flat_pace for row in rows):
        text += " Le relief est pris en compte."
    if heat:
        text += f" Il faisait chaud : {heat} s/km de plus acceptées."
    return text


def _advice(
    rows: tuple[RepetitionPace, ...],
    fastest: int,
    slowest: int,
    effort: str | None,
) -> str:
    middle = _clock(round((fastest + slowest) / 2))
    fast = sum(row.status == FAST for row in rows)
    slow = sum(row.status == SLOW for row in rows)
    first, last = (row.flat_pace or row.pace for row in (rows[0], rows[-1]))

    if rows[-1].status == SLOW and last - first >= _FADE_SECONDS:
        return (
            f"Départ trop rapide pour tenir jusqu'au bout : cale ta première "
            f"répétition sur {middle}/km, quitte à finir un peu plus vite."
        )
    if fast * 2 > len(rows):
        if effort in (IN, SLOW):
            return (
                "Tu vas plus vite que prévu sans que ta FC monte trop : bon signe. "
                "Garde quand même l'allure prévue ; si ça se répète, il faudra "
                "revoir tes allures."
            )
        return (
            f"Retiens-toi sur les répétitions : vise {middle}/km. Plus vite que "
            "prévu, ce n'est plus le même travail."
        )
    if slow * 2 > len(rows):
        if effort in (IN, FAST):
            return (
                "Ta FC montre que l'effort était là : ne force pas pour rattraper "
                "l'allure, elle viendra avec la forme."
            )
        return f"La prochaine fois, installe-toi à {middle}/km dès la première répétition."
    if fast or slow:
        return f"La prochaine fois, cherche la régularité : {middle}/km du début à la fin."
    return "Allure tenue : garde la même la prochaine fois."


def _missed(rows: tuple[RepetitionPace, ...], effort: str | None) -> bool:
    return any(
        effort == side
        and sum(
            row.status == side and abs(row.gap) > _CLEAR_MISS_SECONDS for row in rows
        ) * 2 > len(rows)
        for side in (FAST, SLOW)
    )


def _clock(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"
