"""Variété de la semaine : séance au seuil 1 et week-end choc.

- Seuil 1 (SV1) : une semaine sur deux, en phase de base, de
  développement ou spécifique, un footing facile devient une séance
  d'endurance active (blocs au seuil 1), à l'écart des séances clés.
  Il reste toujours au moins un footing facile dans la semaine.
- Week-end choc : pour un long trail, deux semaines et quatre semaines
  avant la semaine du pic, le footing voisin de la sortie longue devient
  une seconde sortie longue plus courte, à courir sur jambes fatiguées.

Les semaines allégées (récupération, affûtage, semaine de course) ne
sont pas modifiées. Règles déterministes, aucun appel à un modèle de
langage.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from opencoach.planning.stimulus.training import (
    StimulusLoadCategory,
    TrainingStimulus,
    stimulus_load_category,
)
from opencoach.planning.weekly.schedule_types import Weekday
from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot
from opencoach.planning.weekly.week_number import continuous_week_number
from opencoach.planning.weekly.training_envelope import TrainingPhase

_WEEKDAY_INDEX = {
    Weekday.MONDAY: 0,
    Weekday.TUESDAY: 1,
    Weekday.WEDNESDAY: 2,
    Weekday.THURSDAY: 3,
    Weekday.FRIDAY: 4,
    Weekday.SATURDAY: 5,
    Weekday.SUNDAY: 6,
}

SV1_PHASES = frozenset({TrainingPhase.BASE, TrainingPhase.BUILD, TrainingPhase.SPECIFIC})
SV1_MIN_MINUTES = _SV1_MIN_MINUTES = 55
SV1_MAX_MINUTES = _SV1_MAX_MINUTES = 75

# Long trail : à partir de 40 km ou de 2 000 m de D+.
LONG_TRAIL_DISTANCE_KM = 40.0
LONG_TRAIL_ELEVATION_M = 2000.0
# Semaines du week-end choc, en jours avant la semaine du pic.
WEEKEND_SHOCK_DAYS_BEFORE_PEAK = frozenset({14, 28})
_SHOCK_SECOND_SHARE = 0.5
_SHOCK_SECOND_MIN = 60
_SHOCK_SECOND_MAX = 150


@dataclass(frozen=True, slots=True)
class VarietyResult:
    slots: tuple[WeeklySessionIntentSlot, ...]
    notes: tuple[str, ...] = ()


def _day(slot: WeeklySessionIntentSlot) -> int:
    return _WEEKDAY_INDEX[slot.day]


def _is_key(slot: WeeklySessionIntentSlot) -> bool:
    stimulus = slot.intent.primary_stimulus
    return (
        stimulus is TrainingStimulus.LONG_ENDURANCE
        or stimulus_load_category(stimulus) is StimulusLoadCategory.QUALITY
    )


def sv1_week(week_start: date) -> bool:
    """Semaines impaires : en alternance avec les semaines de côte."""

    return continuous_week_number(week_start) % 2 == 1


# Lignes droites : sur un footing assez long, en semaine de travail.
STRIDES_MIN_MINUTES = 30
STRIDES_PHASES = frozenset({TrainingPhase.BASE, TrainingPhase.BUILD, TrainingPhase.SPECIFIC})


def add_strides(
    slots: tuple[WeeklySessionIntentSlot, ...],
    *,
    phase: TrainingPhase,
    light_week: bool,
) -> tuple[WeeklySessionIntentSlot, ...]:
    """Un footing par semaine de travail finit par des lignes droites."""

    if light_week or phase not in STRIDES_PHASES:
        return slots
    for index, slot in enumerate(slots):
        if slot.intent.primary_stimulus is not TrainingStimulus.AEROBIC_EASY:
            continue
        longest = slot.intent.duration_max_minutes or slot.duration_available_minutes
        if longest is not None and longest < STRIDES_MIN_MINUTES:
            continue
        updated = list(slots)
        updated[index] = replace(slot, strides=True)
        return tuple(updated)
    return slots


def apply_sv1_rotation(
    *,
    week_start: date,
    phase: TrainingPhase,
    slots: tuple[WeeklySessionIntentSlot, ...],
    light_week: bool,
    every_week: bool = False,
) -> VarietyResult:
    """Une semaine sur deux, ou chaque semaine quand l'endurance est la priorité du bloc."""

    wanted = (
        # Jamais deux séances au seuil 1 dans la même semaine.
        all(slot.intent.primary_stimulus is not TrainingStimulus.AEROBIC_ENDURANCE for slot in slots)
        if every_week
        else sv1_week(week_start)
    )
    if light_week or phase not in SV1_PHASES or not wanted:
        return VarietyResult(slots=slots)

    easy = [
        index
        for index, slot in enumerate(slots)
        if slot.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
        and (slot.duration_available_minutes is None or slot.duration_available_minutes >= _SV1_MIN_MINUTES)
    ]
    easy_count = sum(
        1 for slot in slots if slot.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
    )
    if not easy or easy_count < 2:
        return VarietyResult(slots=slots)

    key_days = [_day(slot) for slot in slots if _is_key(slot)]

    def distance(index: int) -> int:
        if not key_days:
            return 7
        return min(abs(_day(slots[index]) - day) for day in key_days)

    candidates = [index for index in easy if distance(index) >= 2]
    if not candidates:
        return VarietyResult(slots=slots)
    index = max(candidates, key=lambda position: (distance(position), -_day(slots[position])))

    slot = slots[index]
    maximum = _SV1_MAX_MINUTES
    if slot.intent.duration_max_minutes is not None:
        maximum = min(maximum, max(_SV1_MIN_MINUTES, slot.intent.duration_max_minutes))
    intent = replace(
        slot.intent,
        primary_stimulus=TrainingStimulus.AEROBIC_ENDURANCE,
        secondary_stimuli=(),
        duration_min_minutes=_SV1_MIN_MINUTES,
        duration_max_minutes=maximum,
        source_requirements=(),
    )
    updated = list(slots)
    updated[index] = replace(slot, intent=intent)
    return VarietyResult(
        slots=tuple(updated),
        notes=("Seuil 1 : un footing devient une séance d'endurance active.",),
    )


def is_long_trail(*, distance_km: float | None, elevation_gain_m: float | None) -> bool:
    return bool(
        (distance_km and distance_km >= LONG_TRAIL_DISTANCE_KM)
        or (elevation_gain_m and elevation_gain_m >= LONG_TRAIL_ELEVATION_M)
    )


def apply_weekend_shock(
    *,
    week_start: date,
    peak_week_start: date | None,
    phase: TrainingPhase,
    slots: tuple[WeeklySessionIntentSlot, ...],
    long_run_minutes: float | None,
    light_week: bool,
) -> VarietyResult:
    """Deux sorties longues sur deux jours de suite (long trail)."""

    if (
        light_week
        or peak_week_start is None
        or phase not in {TrainingPhase.BUILD, TrainingPhase.SPECIFIC}
        or (peak_week_start - week_start).days not in WEEKEND_SHOCK_DAYS_BEFORE_PEAK
    ):
        return VarietyResult(slots=slots)

    long_indexes = [
        index
        for index, slot in enumerate(slots)
        if slot.intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
    ]
    if len(long_indexes) != 1:
        return VarietyResult(slots=slots)
    long_index = long_indexes[0]
    long_day = _day(slots[long_index])

    neighbours = [
        index
        for index, slot in enumerate(slots)
        if abs(_day(slot) - long_day) == 1
        and slot.intent.primary_stimulus
        in {TrainingStimulus.AEROBIC_EASY, TrainingStimulus.AEROBIC_ENDURANCE}
    ]
    if not neighbours:
        return VarietyResult(slots=slots)
    # Le lendemain de préférence : la seconde sortie se court sur la fatigue.
    second_index = max(neighbours, key=lambda index: _day(slots[index]))
    second = slots[second_index]

    reference = long_run_minutes or slots[long_index].intent.duration_max_minutes or 120
    target = int(round(min(_SHOCK_SECOND_MAX, max(_SHOCK_SECOND_MIN, reference * _SHOCK_SECOND_SHARE)) / 5) * 5)
    available = second.duration_available_minutes
    if available is not None:
        if available < _SHOCK_SECOND_MIN:
            return VarietyResult(slots=slots)
        target = min(target, available)

    intent = replace(
        slots[long_index].intent,
        duration_min_minutes=_SHOCK_SECOND_MIN,
        duration_max_minutes=target,
    )
    first_day, second_day = (1, 2) if long_day < _day(second) else (2, 1)
    updated = list(slots)
    updated[long_index] = replace(slots[long_index], weekend_shock_day=first_day)
    updated[second_index] = replace(second, intent=intent, weekend_shock_day=second_day)
    return VarietyResult(
        slots=tuple(updated),
        notes=(
            "Week-end choc : deux sorties longues de suite pour habituer "
            "les jambes à courir fatiguées.",
        ),
    )
