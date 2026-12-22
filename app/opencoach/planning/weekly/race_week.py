"""Règles des jours qui entourent une course.

Les fenêtres de protection bloquent déjà la qualité et la force avant
une course préparatoire. Elles ne limitaient pas la durée : une semaine
de course pouvait garder un footing de 90 minutes la veille du départ.

Ce module ajuste les créneaux déjà placés :

- veille de course : activation courte (40 min au plus, échauffement compris) ;
- avant-veille : footing facile court (45 min au plus) ;
- autres jours protégés avant la course : séance facile (60 min au plus) ;
- jours de récupération après la course : séance facile courte, sans
  sortie longue ni qualité.

Il ne choisit ni les jours ni le contenu détaillé des séances.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date, timedelta

from opencoach.planning.sessions.intent import (
    SessionIntent,
    SessionIntentImportance,
)
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    StimulusLoadCategory,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
    stimulus_load_category,
)
from opencoach.planning.weekly.schedule_types import (
    Weekday,
)
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)


_WEEKDAY_INDEX = {
    Weekday.MONDAY: 0,
    Weekday.TUESDAY: 1,
    Weekday.WEDNESDAY: 2,
    Weekday.THURSDAY: 3,
    Weekday.FRIDAY: 4,
    Weekday.SATURDAY: 5,
    Weekday.SUNDAY: 6,
}

# Durée maximale selon le nombre de jours avant la course.
_PRE_RACE_MAX_MINUTES = {
    1: 40,
    2: 45,
}
_PROTECTED_MAX_MINUTES = 60
_RECOVERY_MAX_MINUTES = 45


@dataclass(frozen=True, slots=True)
class RaceWeekAdjustment:
    """Créneaux ajustés et explications associées."""

    slots: tuple[WeeklySessionIntentSlot, ...]
    notes: tuple[str, ...]


def slot_date(
    *,
    week_start: date,
    day: Weekday,
) -> date:
    """Date réelle d'un créneau dans la semaine."""

    return week_start + timedelta(
        days=_WEEKDAY_INDEX[day]
    )


def _days_to_next_race(
    current: date,
    race_dates: tuple[date, ...],
) -> int | None:
    upcoming = [
        (race_date - current).days
        for race_date in race_dates
        if race_date > current
    ]
    return min(upcoming) if upcoming else None


def _activation_intent(
    intent: SessionIntent,
) -> SessionIntent:
    return replace(
        intent,
        primary_stimulus=TrainingStimulus.PRE_RACE_ACTIVATION,
        secondary_stimuli=(),
        importance=SessionIntentImportance.SUPPORT,
        specificity=SpecificityLevel.LOW,
        substitution=SubstitutionPolicy.ALLOWED,
        preferred_modalities=(TrainingModality.RUNNING,),
        required_modalities=(),
        duration_min_minutes=20,
        duration_max_minutes=_PRE_RACE_MAX_MINUTES[1],
        source_requirements=(),
    )


def _easy_intent(
    intent: SessionIntent,
    *,
    maximum: int,
    stimulus: TrainingStimulus = TrainingStimulus.AEROBIC_EASY,
) -> SessionIntent:
    minimum = min(
        intent.duration_min_minutes or 20,
        maximum,
        30,
    )
    return replace(
        intent,
        primary_stimulus=stimulus,
        secondary_stimuli=(),
        importance=SessionIntentImportance.SUPPORT,
        specificity=SpecificityLevel.LOW,
        substitution=SubstitutionPolicy.ALLOWED,
        preferred_modalities=(TrainingModality.RUNNING,),
        required_modalities=(),
        duration_min_minutes=minimum,
        duration_max_minutes=maximum,
        source_requirements=(),
    )


def _capped(
    slot: WeeklySessionIntentSlot,
    *,
    intent: SessionIntent,
    maximum: int,
) -> WeeklySessionIntentSlot:
    available = (
        maximum
        if slot.duration_available_minutes is None
        else min(slot.duration_available_minutes, maximum)
    )
    if (
        intent.duration_min_minutes is not None
        and intent.duration_min_minutes > available
    ):
        intent = replace(
            intent,
            duration_min_minutes=available,
        )
    return replace(
        slot,
        intent=intent,
        duration_available_minutes=available,
    )


def apply_race_week_rules(
    *,
    week_start: date,
    slots: tuple[WeeklySessionIntentSlot, ...],
    reserved_race_dates: tuple[date, ...],
    protection_dates: tuple[date, ...] = (),
    recovery_dates: tuple[date, ...] = (),
) -> RaceWeekAdjustment:
    """Applique les règles de veille de course et de récupération."""

    if not reserved_race_dates:
        return RaceWeekAdjustment(slots=slots, notes=())

    protected = set(protection_dates)
    recovering = set(recovery_dates)
    adjusted: list[WeeklySessionIntentSlot] = []
    notes: list[str] = []

    for slot in slots:
        current = slot_date(week_start=week_start, day=slot.day)
        days_before = _days_to_next_race(current, reserved_race_dates)
        category = stimulus_load_category(slot.intent.primary_stimulus)
        is_strength = category is StimulusLoadCategory.STRENGTH

        if days_before is not None and days_before in _PRE_RACE_MAX_MINUTES:
            if is_strength:
                notes.append(
                    f"{current.isoformat()} : renforcement retiré à "
                    f"J-{days_before} d'une course."
                )
                continue
            maximum = _PRE_RACE_MAX_MINUTES[days_before]
            intent = (
                _activation_intent(slot.intent)
                if days_before == 1
                else _easy_intent(slot.intent, maximum=maximum)
            )
            adjusted.append(
                _capped(slot, intent=intent, maximum=maximum)
            )
            continue

        if current in protected:
            if is_strength:
                notes.append(
                    f"{current.isoformat()} : renforcement retiré "
                    "pendant l'approche d'une course."
                )
                continue
            intent = slot.intent
            if (
                category is StimulusLoadCategory.QUALITY
                or intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
            ):
                intent = _easy_intent(
                    intent,
                    maximum=_PROTECTED_MAX_MINUTES,
                )
            adjusted.append(
                _capped(slot, intent=intent, maximum=_PROTECTED_MAX_MINUTES)
            )
            continue

        if current in recovering:
            if is_strength:
                adjusted.append(slot)
                continue
            days_after = min(
                (
                    (current - race_date).days
                    for race_date in reserved_race_dates
                    if race_date < current
                ),
                default=None,
            )
            early = days_after is not None and days_after <= 3
            maximum = (
                _RECOVERY_MAX_MINUTES
                if early
                else _PROTECTED_MAX_MINUTES
            )
            adjusted.append(
                _capped(
                    slot,
                    intent=_easy_intent(
                        slot.intent,
                        maximum=maximum,
                        stimulus=(
                            TrainingStimulus.RECOVERY
                            if days_after is not None and days_after <= 2
                            else TrainingStimulus.AEROBIC_EASY
                        ),
                    ),
                    maximum=maximum,
                )
            )
            continue

        adjusted.append(slot)

    return RaceWeekAdjustment(
        slots=tuple(adjusted),
        notes=tuple(notes),
    )


def cap_long_run_slot(
    *,
    slots: tuple[WeeklySessionIntentSlot, ...],
    maximum_minutes: int,
) -> tuple[WeeklySessionIntentSlot, ...]:
    """Limite la durée de la sortie longue à sa cible de préparation."""

    updated: list[WeeklySessionIntentSlot] = []
    for slot in slots:
        intent = slot.intent
        if intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE:
            maximum = (
                maximum_minutes
                if intent.duration_max_minutes is None
                else min(intent.duration_max_minutes, maximum_minutes)
            )
            minimum = intent.duration_min_minutes
            if minimum is not None and minimum > maximum:
                minimum = maximum
            slot = replace(
                slot,
                intent=replace(
                    intent,
                    duration_min_minutes=minimum,
                    duration_max_minutes=maximum,
                ),
            )
        updated.append(slot)
    return tuple(updated)


def ensure_long_run_slot(
    *,
    week_start: date,
    slots: tuple[WeeklySessionIntentSlot, ...],
    minimum_minutes: int,
) -> tuple[WeeklySessionIntentSlot, ...]:
    """Garantit une sortie longue lorsque la préparation l'exige.

    Utilisé pour les semaines de récupération : la sortie longue est
    raccourcie mais conservée. Le dernier footing facile de la semaine
    sans plafond de durée devient la sortie longue.
    """

    if any(
        slot.intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
        for slot in slots
    ):
        return slots

    candidates = [
        index
        for index, slot in enumerate(slots)
        if slot.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
        and (
            slot.duration_available_minutes is None
            or slot.duration_available_minutes >= minimum_minutes
        )
    ]
    if not candidates:
        return slots

    index = max(
        candidates,
        key=lambda position: _WEEKDAY_INDEX[slots[position].day],
    )
    slot = slots[index]
    intent = replace(
        slot.intent,
        primary_stimulus=TrainingStimulus.LONG_ENDURANCE,
        secondary_stimuli=(),
        importance=SessionIntentImportance.IMPORTANT,
        specificity=SpecificityLevel.MODERATE,
        substitution=SubstitutionPolicy.CONDITIONAL,
        preferred_modalities=(
            TrainingModality.TRAIL_RUNNING,
            TrainingModality.RUNNING,
        ),
        required_modalities=(),
        duration_min_minutes=min(60, minimum_minutes),
        duration_max_minutes=300,
        source_requirements=(),
    )
    updated = list(slots)
    updated[index] = replace(slot, intent=intent)
    return _strength_off_long_run_day(tuple(updated), long_day=slot.day)


def _strength_off_long_run_day(
    slots: tuple[WeeklySessionIntentSlot, ...],
    *,
    long_day: Weekday,
) -> tuple[WeeklySessionIntentSlot, ...]:
    """Jamais de renforcement le jour d'une sortie longue.

    Il passe au dernier jour d'avant sans séance dure ni sortie longue ;
    sans jour possible, il est retiré de la semaine.
    """

    strength = [
        index for index, slot in enumerate(slots)
        if slot.day is long_day
        and stimulus_load_category(slot.intent.primary_stimulus) is StimulusLoadCategory.STRENGTH
    ]
    if not strength:
        return slots
    busy = {
        slot.day for slot in slots
        if slot.intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
        or stimulus_load_category(slot.intent.primary_stimulus) in {
            StimulusLoadCategory.QUALITY,
            StimulusLoadCategory.STRENGTH,
        }
    }
    candidates = sorted(
        {
            slot.day for slot in slots
            if slot.day not in busy
            and _WEEKDAY_INDEX[slot.day] < _WEEKDAY_INDEX[long_day]
        },
        key=lambda day: _WEEKDAY_INDEX[day],
    )
    updated = list(slots)
    for index in reversed(strength):
        if candidates:
            updated[index] = replace(updated[index], day=candidates[-1])
        else:
            del updated[index]
    return tuple(sorted(updated, key=lambda slot: _WEEKDAY_INDEX[slot.day]))
