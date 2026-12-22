from datetime import date

from opencoach.planning.sessions.intent import (
    SessionIntent,
    SessionIntentImportance,
)
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.race_week import (
    apply_race_week_rules,
    ensure_long_run_slot,
)
from opencoach.planning.weekly.schedule_types import (
    FatigueBudget,
    Weekday,
)
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)


WEEK = date(2027, 2, 1)
RACE = date(2027, 2, 6)  # samedi


def _slot(day: Weekday, stimulus: TrainingStimulus, minutes=None):
    return WeeklySessionIntentSlot(
        slot_id=f"{day.value}-{stimulus.value}",
        day=day,
        intent=SessionIntent(
            primary_stimulus=stimulus,
            secondary_stimuli=(),
            importance=SessionIntentImportance.KEY,
            specificity=SpecificityLevel.MODERATE,
            substitution=SubstitutionPolicy.CONDITIONAL,
            preferred_modalities=(TrainingModality.RUNNING,),
            required_modalities=(),
            duration_min_minutes=40,
            duration_max_minutes=180,
        ),
        fatigue_budget=FatigueBudget.MODERATE,
        duration_available_minutes=minutes,
    )


def _by_day(slots):
    return {slot.day: slot for slot in slots}


def test_eve_of_race_becomes_short_activation() -> None:
    result = apply_race_week_rules(
        week_start=WEEK,
        slots=(
            _slot(Weekday.MONDAY, TrainingStimulus.THRESHOLD),
            _slot(Weekday.THURSDAY, TrainingStimulus.AEROBIC_EASY, 90),
            _slot(Weekday.FRIDAY, TrainingStimulus.THRESHOLD, 90),
        ),
        reserved_race_dates=(RACE,),
        protection_dates=(date(2027, 2, 3), date(2027, 2, 4), date(2027, 2, 5)),
    )
    slots = _by_day(result.slots)
    friday = slots[Weekday.FRIDAY]
    assert friday.intent.primary_stimulus is TrainingStimulus.PRE_RACE_ACTIVATION
    assert friday.duration_available_minutes == 40
    thursday = slots[Weekday.THURSDAY]
    assert thursday.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
    assert thursday.duration_available_minutes == 45
    # Lundi n'est pas protégé : séance conservée.
    assert slots[Weekday.MONDAY].intent.primary_stimulus is TrainingStimulus.THRESHOLD


def test_strength_removed_before_race_and_kept_in_recovery() -> None:
    result = apply_race_week_rules(
        week_start=WEEK,
        slots=(
            _slot(Weekday.WEDNESDAY, TrainingStimulus.STRENGTH_LOWER_BODY),
            _slot(Weekday.FRIDAY, TrainingStimulus.STRENGTH_CORE),
        ),
        reserved_race_dates=(date(2027, 2, 4), date(2027, 2, 6)),
        protection_dates=(date(2027, 2, 3),),
    )
    assert result.slots == ()
    assert len(result.notes) == 2


def test_protected_long_run_becomes_easy_and_capped() -> None:
    result = apply_race_week_rules(
        week_start=WEEK,
        slots=(_slot(Weekday.TUESDAY, TrainingStimulus.LONG_ENDURANCE),),
        reserved_race_dates=(RACE,),
        protection_dates=(date(2027, 2, 2),),
    )
    slot = result.slots[0]
    assert slot.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
    assert slot.duration_available_minutes == 60


def test_recovery_days_after_race_are_short() -> None:
    week = date(2027, 2, 8)
    result = apply_race_week_rules(
        week_start=week,
        slots=(
            _slot(Weekday.MONDAY, TrainingStimulus.THRESHOLD),
            _slot(Weekday.WEDNESDAY, TrainingStimulus.AEROBIC_EASY),
            _slot(Weekday.FRIDAY, TrainingStimulus.AEROBIC_EASY),
        ),
        reserved_race_dates=(RACE,),
        recovery_dates=(date(2027, 2, 8), date(2027, 2, 10), date(2027, 2, 12)),
    )
    slots = _by_day(result.slots)
    assert slots[Weekday.MONDAY].intent.primary_stimulus is TrainingStimulus.RECOVERY
    assert slots[Weekday.MONDAY].duration_available_minutes == 45
    assert slots[Weekday.WEDNESDAY].duration_available_minutes == 60
    assert slots[Weekday.FRIDAY].duration_available_minutes == 60


def test_no_race_leaves_slots_untouched() -> None:
    slots = (_slot(Weekday.MONDAY, TrainingStimulus.THRESHOLD),)
    result = apply_race_week_rules(
        week_start=WEEK,
        slots=slots,
        reserved_race_dates=(),
    )
    assert result.slots == slots


def test_ensure_long_run_converts_latest_easy_slot() -> None:
    slots = (
        _slot(Weekday.MONDAY, TrainingStimulus.AEROBIC_EASY),
        _slot(Weekday.WEDNESDAY, TrainingStimulus.THRESHOLD),
        _slot(Weekday.SUNDAY, TrainingStimulus.AEROBIC_EASY),
    )
    result = ensure_long_run_slot(
        week_start=WEEK,
        slots=slots,
        minimum_minutes=90,
    )
    assert result[2].intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
    assert result[0].intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
    # Déjà une sortie longue : rien ne change.
    assert ensure_long_run_slot(
        week_start=WEEK,
        slots=result,
        minimum_minutes=90,
    ) == result


def test_long_run_moved_by_race_never_shares_day_with_strength() -> None:
    # Dimanche protégé avant une course : la sortie longue passe au vendredi,
    # où un renforcement était déjà prévu. Il change de jour.
    slots = (
        _slot(Weekday.TUESDAY, TrainingStimulus.AEROBIC_ENDURANCE),
        _slot(Weekday.THURSDAY, TrainingStimulus.UPHILL_STRENGTH_ENDURANCE),
        _slot(Weekday.FRIDAY, TrainingStimulus.AEROBIC_EASY),
        _slot(Weekday.FRIDAY, TrainingStimulus.STRENGTH_LOWER_BODY),
        _slot(Weekday.SUNDAY, TrainingStimulus.AEROBIC_EASY, 60),
    )
    result = ensure_long_run_slot(week_start=WEEK, slots=slots, minimum_minutes=90)
    friday = [s.intent.primary_stimulus for s in result if s.day is Weekday.FRIDAY]
    assert friday == [TrainingStimulus.LONG_ENDURANCE]
    strength = [s for s in result if s.intent.primary_stimulus is TrainingStimulus.STRENGTH_LOWER_BODY]
    assert [s.day for s in strength] == [Weekday.TUESDAY]


def test_strength_dropped_when_no_day_is_free_before_long_run() -> None:
    slots = (
        _slot(Weekday.MONDAY, TrainingStimulus.THRESHOLD),
        _slot(Weekday.MONDAY, TrainingStimulus.STRENGTH_LOWER_BODY),
        _slot(Weekday.TUESDAY, TrainingStimulus.AEROBIC_EASY),
        _slot(Weekday.TUESDAY, TrainingStimulus.STRENGTH_CORE),
    )
    result = ensure_long_run_slot(week_start=WEEK, slots=slots, minimum_minutes=90)
    tuesday = [s.intent.primary_stimulus for s in result if s.day is Weekday.TUESDAY]
    assert tuesday == [TrainingStimulus.LONG_ENDURANCE]
    assert len(result) == 3
