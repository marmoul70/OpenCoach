"""Régularité des horaires de sommeil (règles pures, sans IA).

Se coucher et se lever à heures fixes compte autant que la durée pour récupérer
(Phillips et al. 2017, indice de régularité du sommeil). On compare chaque nuit à
l'heure habituelle (médiane) sur les 14 dernières nuits, et le milieu de la nuit du
week-end à celui de la semaine (« décalage du week-end »). Jamais de note de forme ni
de séance changée : une remarque, c'est tout.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from statistics import median

MIN_NIGHTS = 7
REGULAR_MINUTES = 30
FAIRLY_REGULAR_MINUTES = 60
WEEKEND_SHIFT_MINUTES = 60
# Heures comptées depuis 18 h : un coucher à 1 h du matin vaut 420, pas 60.
_EVENING_START = 18 * 60


@dataclass(frozen=True, slots=True)
class NightTimes:
    day: date  # jour du réveil
    start: datetime
    end: datetime


@dataclass(frozen=True, slots=True)
class SleepRegularity:
    level: str  # regular | fairly_regular | irregular
    title: str
    message: str
    nights: int
    usual_bedtime: str
    usual_wake: str
    bedtime_spread: int
    wake_spread: int
    weekend_shift: int | None


def _since_evening(value: datetime) -> int:
    return (value.hour * 60 + value.minute - _EVENING_START) % (24 * 60)


def clock_text(minutes_since_evening: float) -> str:
    total = int(round(minutes_since_evening + _EVENING_START)) % (24 * 60)
    return f"{total // 60}\u00a0h\u00a0{total % 60:02d}"


def _spread(values: list[int]) -> int:
    """Écart moyen à l'heure habituelle, en minutes (robuste à une nuit isolée)."""

    center = median(values)
    return round(sum(abs(value - center) for value in values) / len(values))


def _duration(minutes: int) -> str:
    if minutes < 60:
        return f"{minutes}\u00a0min"
    hours, rest = divmod(minutes, 60)
    return f"{hours}\u00a0h\u00a0{rest:02d}" if rest else f"{hours}\u00a0h"


def sleep_regularity(nights: list[NightTimes]) -> SleepRegularity | None:
    """Verdict sur les horaires des nuits données (14 au plus conseillé), ou None si trop peu."""

    if len(nights) < MIN_NIGHTS:
        return None
    bedtimes = [_since_evening(night.start) for night in nights]
    wakes = [_since_evening(night.end) for night in nights]
    bed_spread, wake_spread = _spread(bedtimes), _spread(wakes)
    worst = max(bed_spread, wake_spread)

    # Week-end = réveils du samedi et du dimanche.
    middles = {night.day: (bed + wake) / 2 for night, bed, wake in zip(nights, bedtimes, wakes)}
    weekend = [value for day, value in middles.items() if day.weekday() >= 5]
    week = [value for day, value in middles.items() if day.weekday() < 5]
    shift = round(median(weekend) - median(week)) if len(weekend) >= 2 and len(week) >= 3 else None

    usual_bed, usual_wake = clock_text(median(bedtimes)), clock_text(median(wakes))
    habits = f"D'habitude, tu te couches vers {usual_bed} et te lèves vers {usual_wake}."
    if worst <= REGULAR_MINUTES:
        level, title = "regular", "Horaires réguliers"
        message = f"{habits} Tes horaires bougent peu (±\u00a0{_duration(worst)}) : c'est ce qui aide le plus à récupérer."
    elif worst <= FAIRLY_REGULAR_MINUTES:
        level, title = "fairly_regular", "Horaires assez réguliers"
        which = "coucher" if bed_spread >= wake_spread else "lever"
        message = (
            f"{habits} Ton heure de {which} varie d'environ {_duration(worst)} : la caler un peu plus aiderait ta récupération."
        )
    else:
        level, title = "irregular", "Horaires qui changent beaucoup"
        message = (
            f"{habits} Tes horaires varient d'environ {_duration(worst)} d'une nuit à l'autre. "
            "Une heure de lever fixe, même le week-end, est le moyen le plus simple de mieux récupérer."
        )
    if shift is not None and abs(shift) >= WEEKEND_SHIFT_MINUTES:
        direction = "plus tard" if shift > 0 else "plus tôt"
        message += f" Le week-end, ta nuit est décalée d'environ {_duration(abs(shift))} {direction} : c'est un petit décalage horaire chaque lundi."
    return SleepRegularity(
        level=level,
        title=title,
        message=message,
        nights=len(nights),
        usual_bedtime=usual_bed,
        usual_wake=usual_wake,
        bedtime_spread=bed_spread,
        wake_spread=wake_spread,
        weekend_shift=shift,
    )
