"""Ce que le coach dit de ton endurance en sortie longue.

À partir des mesures de ``training/durability.py`` : où tu en es, si tu
progresses, et comment une sortie se situe par rapport aux précédentes.
Les sorties par forte chaleur sont mises à part : la FC y monte de toute
façon.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median
from uuid import UUID

# Une sortie compte comme longue à partir d'1 h 15.
LONG_RUN_SECONDS = 75 * 60
HOT_TEMPERATURE_C = 24.0
SOLID_PERCENT = 5.0
FRAGILE_PERCENT = 10.0
# Écart minimal pour parler de changement : en dessous, c'est du bruit.
MEANINGFUL_POINTS = 3.0

_MIN_OUTINGS = 3
_RECENT_OUTINGS = 5
_PREVIOUS_OUTINGS = 8
_RECENT_DAYS = 180
_HISTORY_DAYS = 365


@dataclass(frozen=True, slots=True)
class EnduranceOuting:
    activity_id: UUID
    day: date
    minutes: int
    drift_percent: float
    temperature_c: float | None = None

    @property
    def hot(self) -> bool:
        return self.temperature_c is not None and self.temperature_c >= HOT_TEMPERATURE_C


@dataclass(frozen=True, slots=True)
class EnduranceSummary:
    # "solid", "fair" ou "fragile".
    level: str
    recent_percent: float
    recent_count: int
    # Niveau d'avant ; None sans assez de sorties.
    previous_percent: float | None
    # "better", "stable", "worse" ou None.
    change: str | None
    message: str


def percent(value: float) -> str:
    rounded = round(value)
    return f"{'+' if rounded > 0 else '−' if rounded < 0 else ''}{abs(rounded)} %"


def _comparable(outings: Sequence[EnduranceOuting]) -> list[EnduranceOuting]:
    return sorted((item for item in outings if not item.hot), key=lambda item: item.day)


def summarize_endurance(outings: Sequence[EnduranceOuting], *, today: date) -> EnduranceSummary | None:
    """Niveau récent et évolution ; None sans 3 sorties longues fiables."""

    usable = [item for item in _comparable(outings) if item.day <= today]
    recent = [item for item in usable if item.day >= today - timedelta(days=_RECENT_DAYS)][-_RECENT_OUTINGS:]
    if len(recent) < _MIN_OUTINGS:
        return None
    start = recent[0].day
    before = usable[: len(usable) - len(recent)]
    previous = [item for item in before if item.day >= start - timedelta(days=_HISTORY_DAYS)][-_PREVIOUS_OUTINGS:]

    level_value = median(item.drift_percent for item in recent)
    previous_value = median(item.drift_percent for item in previous) if len(previous) >= _MIN_OUTINGS else None
    change = None
    if previous_value is not None:
        delta = level_value - previous_value
        change = "better" if delta <= -MEANINGFUL_POINTS else "worse" if delta >= MEANINGFUL_POINTS else "stable"

    level = "solid" if level_value < SOLID_PERCENT else "fair" if level_value <= FRAGILE_PERCENT else "fragile"
    return EnduranceSummary(
        level=level,
        recent_percent=round(level_value, 1),
        recent_count=len(recent),
        previous_percent=round(previous_value, 1) if previous_value is not None else None,
        change=change,
        message=_message(level, level_value, len(recent), previous_value, change),
    )


def _message(level: str, value: float, count: int, previous: float | None, change: str | None) -> str:
    opening = {
        "solid": "Tu tiens bien la durée",
        "fair": "Ton endurance est correcte, avec une marge de progrès",
        "fragile": "Ton cœur monte nettement en fin de sortie longue",
    }[level]
    text = f"{opening} : {percent(value)} sur tes {count} dernières sorties longues."
    if change == "better":
        text += f" C'est mieux qu'avant ({percent(previous)}) : ton endurance progresse"
        text += "." if count >= _RECENT_OUTINGS else ", à confirmer sur les prochaines."
    elif change == "worse":
        text += f" C'est moins bien qu'avant ({percent(previous)}) : fatigue, départ trop rapide ou reprise."
    elif change == "stable":
        text += " C'est stable par rapport aux précédentes."
    return text


def usual_drift(earlier: Sequence[EnduranceOuting]) -> tuple[float, int] | None:
    """Dérive habituelle (médiane) sur les dernières sorties longues fiables, et leur nombre."""

    usual = _comparable(earlier)[-_RECENT_OUTINGS:]
    if len(usual) < _MIN_OUTINGS:
        return None
    return median(item.drift_percent for item in usual), len(usual)


def compare_outing(
    *,
    drift_percent: float | None,
    moving_seconds: int | None,
    temperature_c: float | None,
    earlier: Sequence[EnduranceOuting],
) -> str | None:
    """Situe une sortie longue par rapport aux précédentes."""

    if drift_percent is None or (moving_seconds or 0) < LONG_RUN_SECONDS:
        return None
    if temperature_c is not None and temperature_c >= HOT_TEMPERATURE_C:
        return None
    usual = _comparable(earlier)[-_RECENT_OUTINGS:]
    if len(usual) < _MIN_OUTINGS:
        return None
    reference = median(item.drift_percent for item in usual)
    numbers = (
        f"{percent(drift_percent)} de dérive cardiaque, contre {percent(reference)} "
        f"d'habitude sur tes {len(usual)} sorties longues précédentes"
    )
    delta = drift_percent - reference
    if delta <= -MEANINGFUL_POINTS:
        return f"Tu as mieux tenu la durée : {numbers}."
    if delta >= MEANINGFUL_POINTS:
        return f"Tu as moins bien tenu la durée : {numbers}."
    return f"Tu as tenu la durée comme d'habitude : {numbers}."


def long_run_advice(summary: EnduranceSummary) -> str:
    """Comment gérer la prochaine sortie longue."""

    if summary.level == "solid":
        return (
            f"Tu tiens bien la durée ({percent(summary.recent_percent)} en deuxième moitié "
            "sur tes dernières sorties longues) : garde la même gestion."
        )
    return (
        f"Sur tes dernières sorties longues, il te faut {percent(summary.recent_percent)} de battements "
        "en deuxième moitié pour avancer pareil : pars plus doucement la première demi-heure, "
        "puis mange et bois avant d'en avoir besoin."
    )
