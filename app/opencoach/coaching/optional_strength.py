"""Renfo en option : une seconde séance courte proposée, jamais imposée.

Deux séances de renforcement par semaine font mieux qu'une pour l'économie
de course (Balsalobre-Fernández 2016, Blagrove 2018), mais c'est beaucoup
pour un débutant : le programme en garde une, la seconde est proposée.
Ignorée, elle n'est ni manquée ni reportée ; ajoutée, elle devient une
séance « en plus » (hors charge, hors programme).

Règles pures, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta

OPTIONAL_MINUTES = 20
# Au moins deux jours entre deux séances de renfo (48 h de récupération).
MIN_DAYS_FROM_STRENGTH = 2

_HEAVY_TYPES = frozenset({
    "threshold", "vo2max", "speed_development", "uphill_strength", "uphill_strength_endurance",
    "uphill_threshold", "downhill_specificity", "race_specific", "long_endurance", "physiological_test",
})
_IGNORED_TYPES = frozenset({"rest", "supplementary"})


@dataclass(frozen=True, slots=True)
class WeekSession:
    day: date
    type: str
    programme: bool  # False : séance « en plus » ajoutée par l'athlète


@dataclass(frozen=True, slots=True)
class OptionalStrength:
    day: date
    zones: tuple[str, ...]
    title: str
    reason: str
    minutes: int = OPTIONAL_MINUTES


def _is_strength(session_type: str) -> bool:
    return session_type.startswith("strength")


def suggest_optional_strength(
    *,
    monday: date,
    today: date,
    sessions: Iterable[WeekSession],
    race_dates: Iterable[date] = (),
    blocked: Iterable[date] = (),
) -> OptionalStrength | None:
    """Au plus une proposition, à partir d'aujourd'hui, dans la semaine de ``monday``."""

    sunday = monday + timedelta(days=6)
    sessions = [item for item in sessions if item.type not in _IGNORED_TYPES]
    programme = [item for item in sessions if item.programme and _is_strength(item.type) and monday <= item.day <= sunday]
    if not programme:
        return None  # semaine sans renfo (course, affûtage, arrêt) : rien à proposer
    if any(not item.programme and _is_strength(item.type) and monday <= item.day <= sunday for item in sessions):
        return None  # déjà une séance de renfo en plus cette semaine
    if any(monday <= race <= sunday for race in race_dates):
        return None
    stopped = set(blocked)
    by_day: dict[date, set[str]] = {}
    for item in sessions:
        by_day.setdefault(item.day, set()).add(item.type)

    def possible(day: date) -> bool:
        if day in stopped:
            return False
        if any(abs((day - item.day).days) < MIN_DAYS_FROM_STRENGTH for item in programme):
            return False
        types = by_day.get(day, set())
        # Ni le jour ni la veille d'une séance dure ou d'une sortie longue : jambes fraîches.
        return not (types | by_day.get(day + timedelta(days=1), set())) & _HEAVY_TYPES

    days = [monday + timedelta(days=offset) for offset in range(7)]
    candidates = [day for day in days if day >= today and possible(day)]
    if not candidates:
        return None
    # D'abord un jour sans séance, puis le plus éloigné du renfo du programme.
    day = min(
        candidates,
        key=lambda item: (bool(by_day.get(item)), -min(abs((item - other.day).days) for other in programme), item),
    )
    legs = any(item.type == "strength_lower_body" for item in programme)
    zones = ("upper", "core") if legs else ("legs",)
    title = "Renfo en option : haut du corps et tronc" if legs else "Renfo en option : jambes"
    reason = (
        "Journée facile : à faire après ton footing ou le soir, si tu en as envie."
        if by_day.get(day)
        else "Pas de séance ce jour-là : un bon moment, si tu en as envie."
    )
    return OptionalStrength(day=day, zones=zones, title=title, reason=reason)
