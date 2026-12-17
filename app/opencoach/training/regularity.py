"""Régularité : une case par jour sur plusieurs semaines, et série de
semaines régulières en cours.

Règles pures. Une semaine est « régulière » si l'athlète a bougé au moins
``ACTIVE_DAYS_TARGET`` jours. La semaine en cours compte dès qu'elle
atteint ce seuil ; sinon la série s'arrête à la semaine précédente, sans
être cassée (la semaine n'est pas finie).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta

ACTIVE_DAYS_TARGET = 3
# Paliers de la case, relatifs à la charge médiane des jours actifs de
# l'athlète (l'échelle de charge varie d'une montre à l'autre).
LIGHT_SHARE = 0.6
HEAVY_SHARE = 1.4


@dataclass(frozen=True, slots=True)
class RegularityDay:
    day: date
    load: float
    level: int  # 0 repos, 1 léger, 2 moyen, 3 gros


@dataclass(frozen=True, slots=True)
class Regularity:
    days: tuple[RegularityDay, ...]
    streak_weeks: int
    active_days: int


def level_limits(loads: Sequence[float]) -> tuple[float, float]:
    active = sorted(load for load in loads if load > 0)
    if not active:
        return (1.0, 2.0)
    middle = len(active) // 2
    median = active[middle] if len(active) % 2 else (active[middle - 1] + active[middle]) / 2
    return (median * LIGHT_SHARE, median * HEAVY_SHARE)


def day_level(load: float, limits: tuple[float, float]) -> int:
    if load <= 0:
        return 0
    if load < limits[0]:
        return 1
    if load < limits[1]:
        return 2
    return 3


def build_regularity(
    loads: Sequence[tuple[date, float]],
    *,
    today: date,
) -> Regularity:
    """``loads`` : charge de chaque jour, du plus ancien au plus récent."""

    limits = level_limits([load for _, load in loads])
    days = tuple(RegularityDay(day, round(load, 1), day_level(load, limits)) for day, load in loads)
    active_by_week: dict[date, int] = {}
    for item in days:
        if item.level > 0:
            monday = item.day - timedelta(days=item.day.weekday())
            active_by_week[monday] = active_by_week.get(monday, 0) + 1

    monday = today - timedelta(days=today.weekday())
    streak = 1 if active_by_week.get(monday, 0) >= ACTIVE_DAYS_TARGET else 0
    week = monday - timedelta(days=7)
    first = days[0].day if days else today
    while week >= first - timedelta(days=6) and active_by_week.get(week, 0) >= ACTIVE_DAYS_TARGET:
        streak += 1
        week -= timedelta(days=7)
    return Regularity(days=days, streak_weeks=streak, active_days=sum(1 for item in days if item.level > 0))
