"""Récupération des athlètes de 50 ans et plus : 72 h entre deux séances dures.

Règles pures. Après 50 ans, la récupération après une séance intense est
plus lente (Tanaka et Seals 2008, Friel « Fast After 50 ») : deux séances
dures (seuil, VMA, vitesse, côtes, descentes, allure de course) sont espacées
d'au moins trois jours, et aucune ne touche la sortie longue (ni la veille,
ni le lendemain). Une séance trop proche est d'abord échangée avec un footing
bien placé, sinon posée un jour libre, sinon remplacée par une séance au
seuil 1, qui ne compte pas comme dure.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import date

from opencoach.planning.stimulus.training import (
    StimulusLoadCategory,
    TrainingStimulus,
    stimulus_load_category,
)
from opencoach.planning.weekly.schedule_types import Weekday

MASTERS_AGE = 50
HARD_GAP_DAYS = 3
_WEEK = list(Weekday)


def age_on(birth_date: str | None, day: date) -> int | None:
    """Âge à une date, d'après une date AAAA-MM-JJ ; None si inconnue."""

    try:
        born = date.fromisoformat((birth_date or "").strip())
    except ValueError:
        return None
    years = day.year - born.year - ((day.month, day.day) < (born.month, born.day))
    return years if 0 < years < 120 else None


def is_masters(age: int | None) -> bool:
    return age is not None and age >= MASTERS_AGE


def _gap(first: Weekday, second: Weekday) -> int:
    distance = abs(_WEEK.index(first) - _WEEK.index(second))
    return min(distance, 7 - distance)


def _is_hard(slot) -> bool:
    return stimulus_load_category(slot.intent.primary_stimulus) is StimulusLoadCategory.QUALITY


def space_hard_sessions(slots, *, available_days) -> tuple[tuple, bool]:
    """Espace les séances dures de 72 h ; rend les séances et si quelque chose a changé."""

    slots = list(slots)
    long_days = {
        slot.day for slot in slots if slot.intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
    }

    def fits(day, *, ignore: set[int]) -> bool:
        if any(_gap(day, long_day) < 2 for long_day in long_days):
            return False
        return all(
            _gap(day, other.day) >= HARD_GAP_DAYS
            for position, other in enumerate(slots)
            if position not in ignore and _is_hard(other)
        )

    changed = False
    # Les séances clés d'abord : ce sont les autres qui bougent.
    order = sorted(
        (position for position, slot in enumerate(slots) if _is_hard(slot)),
        key=lambda position: (slots[position].intent.importance.value != "key", position),
    )
    placed: list[int] = []
    for position in order:
        slot = slots[position]
        others = {index for index in range(len(slots)) if index != position and index not in placed}
        if fits(slot.day, ignore=others | {position}):
            placed.append(position)
            continue
        changed = True
        ignore = others | {position}
        easy = next(
            (
                index for index, other in enumerate(slots)
                if other.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
                and fits(other.day, ignore=ignore)
            ),
            None,
        )
        used = {other.day for other in slots}
        free = next(
            (day for day in _WEEK if day in available_days and day not in used and fits(day, ignore=ignore)),
            None,
        )
        if easy is not None:
            other = slots[easy]
            slots[position] = replace(slot, day=other.day, duration_available_minutes=other.duration_available_minutes)
            slots[easy] = replace(other, day=slot.day, duration_available_minutes=slot.duration_available_minutes)
            placed.append(position)
        elif free is not None:
            slots[position] = replace(slot, day=free, duration_available_minutes=None)
            placed.append(position)
        else:
            slots[position] = replace(
                slot,
                intent=replace(
                    slot.intent,
                    primary_stimulus=TrainingStimulus.AEROBIC_ENDURANCE,
                    secondary_stimuli=(),
                ),
            )
    return tuple(slots), changed
