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
from opencoach.planning.weekly.race_week import cap_long_run_slot
from opencoach.planning.weekly.schedule_types import (
    FatigueBudget,
    Weekday,
)
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)
from opencoach.planning.weekly.trail_rotation import (
    apply_trail_rotation,
    is_trail_race,
)
from opencoach.planning.weekly.training_envelope import TrainingPhase


HILL_WEEK = date(2026, 12, 7)  # semaine ISO 50 (paire)
FLAT_WEEK = date(2026, 12, 14)  # semaine ISO 51 (impaire)


def _slot(day, stimulus, *, required=False, maximum=None):
    return WeeklySessionIntentSlot(
        slot_id=f"{day.value}-{stimulus.value}",
        day=day,
        intent=SessionIntent(
            primary_stimulus=stimulus,
            secondary_stimuli=(),
            importance=SessionIntentImportance.KEY,
            specificity=SpecificityLevel.MODERATE,
            substitution=(
                SubstitutionPolicy.FORBIDDEN
                if required
                else SubstitutionPolicy.ALLOWED
            ),
            preferred_modalities=(TrainingModality.RUNNING,),
            required_modalities=(
                (TrainingModality.RUNNING,) if required else ()
            ),
            duration_min_minutes=40,
            duration_max_minutes=maximum,
        ),
        fatigue_budget=FatigueBudget.HIGH,
    )


SLOTS = (
    _slot(Weekday.MONDAY, TrainingStimulus.SPEED_DEVELOPMENT, required=True),
    _slot(Weekday.WEDNESDAY, TrainingStimulus.AEROBIC_EASY),
    _slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE),
)


def test_trail_detection_uses_elevation_ratio() -> None:
    assert is_trail_race(distance_km=42, elevation_gain_m=1300)
    assert not is_trail_race(distance_km=42, elevation_gain_m=300)
    assert not is_trail_race(distance_km=42, elevation_gain_m=None)


def test_base_hill_week_turns_speed_into_uphill_strength() -> None:
    result = apply_trail_rotation(
        week_start=HILL_WEEK,
        phase=TrainingPhase.BASE,
        slots=SLOTS,
        race_name="Trail",
        light_week=False,
    )
    monday = result.slots[0].intent
    assert monday.primary_stimulus is TrainingStimulus.UPHILL_STRENGTH
    assert monday.preferred_modalities[0] is TrainingModality.TRAIL_RUNNING
    assert monday.substitution is SubstitutionPolicy.CONDITIONAL
    assert result.slots[1:] == SLOTS[1:]
    assert "force en côte" in result.notes[0]


def test_base_flat_week_keeps_generic_quality() -> None:
    result = apply_trail_rotation(
        week_start=FLAT_WEEK,
        phase=TrainingPhase.BASE,
        slots=SLOTS,
        race_name="Trail",
        light_week=False,
    )
    assert result.slots == SLOTS
    assert result.notes == ()


def test_build_hill_week_uses_uphill_threshold() -> None:
    slots = (
        _slot(Weekday.MONDAY, TrainingStimulus.THRESHOLD),
    ) + SLOTS[1:]
    result = apply_trail_rotation(
        week_start=HILL_WEEK,
        phase=TrainingPhase.BUILD,
        slots=slots,
        race_name="Trail",
        light_week=False,
    )
    assert result.slots[0].intent.primary_stimulus is TrainingStimulus.UPHILL_THRESHOLD


def test_specific_phase_adds_downhill_on_second_quality() -> None:
    slots = (
        _slot(Weekday.MONDAY, TrainingStimulus.UPHILL_STRENGTH),
        _slot(Weekday.FRIDAY, TrainingStimulus.THRESHOLD),
        _slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE),
    )
    result = apply_trail_rotation(
        week_start=FLAT_WEEK,
        phase=TrainingPhase.SPECIFIC,
        slots=slots,
        race_name="Trail",
        light_week=False,
    )
    stimuli = [slot.intent.primary_stimulus for slot in result.slots]
    assert stimuli[1] is TrainingStimulus.DOWNHILL_SPECIFICITY


def test_light_week_is_untouched() -> None:
    result = apply_trail_rotation(
        week_start=HILL_WEEK,
        phase=TrainingPhase.BASE,
        slots=SLOTS,
        race_name="Trail",
        light_week=True,
    )
    assert result.slots == SLOTS


def test_cap_long_run_slot_limits_only_the_long_run() -> None:
    capped = cap_long_run_slot(
        slots=(
            _slot(Weekday.WEDNESDAY, TrainingStimulus.AEROBIC_EASY),
            _slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE, maximum=300),
        ),
        maximum_minutes=130,
    )
    assert capped[0].intent.duration_max_minutes is None
    assert capped[1].intent.duration_max_minutes == 130
