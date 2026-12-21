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


def _rotate(phase, week, *stimuli):
    days = (Weekday.WEDNESDAY, Weekday.FRIDAY)
    slots = tuple(
        _slot(day, stimulus) for day, stimulus in zip(days, stimuli)
    ) + (_slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE),)
    result = apply_trail_rotation(
        week_start=week,
        phase=phase,
        slots=slots,
        race_name="Trail",
        light_week=False,
    )
    return [slot.intent.primary_stimulus for slot in result.slots[:-1]]


def test_two_quality_sessions_always_include_a_running_session_and_relief() -> None:
    """Même en préparation trail : une séance en courant et du relief."""

    from opencoach.planning.weekly.trail_rotation import running_stimulus

    strength = TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
    climb = TrainingStimulus.UPHILL_THRESHOLD
    downhill = TrainingStimulus.DOWNHILL_SPECIFICITY
    for phase, flat_relief in (
        (TrainingPhase.BUILD, climb),
        (TrainingPhase.SPECIFIC, downhill),
    ):
        assert _rotate(phase, HILL_WEEK, strength, climb) == [running_stimulus(phase, HILL_WEEK), strength]
        assert _rotate(phase, FLAT_WEEK, strength, climb) == [running_stimulus(phase, FLAT_WEEK), flat_relief]


def test_running_session_cycles_through_threshold_vma_and_sv1() -> None:
    """Toute la gamme en courant sur trois semaines (demande de l'athlète)."""

    from datetime import timedelta

    from opencoach.planning.weekly.trail_rotation import running_stimulus

    for phase in (TrainingPhase.BUILD, TrainingPhase.SPECIFIC):
        seen = {running_stimulus(phase, HILL_WEEK + timedelta(weeks=i)) for i in range(3)}
        assert seen == {
            TrainingStimulus.THRESHOLD,
            TrainingStimulus.VO2MAX,
            TrainingStimulus.AEROBIC_ENDURANCE,
        }


def test_single_quality_session_alternates_running_and_relief() -> None:
    from opencoach.planning.weekly.trail_rotation import running_stimulus

    climb = TrainingStimulus.UPHILL_THRESHOLD
    assert _rotate(TrainingPhase.SPECIFIC, FLAT_WEEK, climb) == [
        running_stimulus(TrainingPhase.SPECIFIC, FLAT_WEEK)
    ]
    assert _rotate(TrainingPhase.SPECIFIC, HILL_WEEK, climb) == [
        TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
    ]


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


def test_short_of_time_keeps_the_long_run_and_one_quality_session() -> None:
    from opencoach.planning.trajectory.service import _keep_most_useful_slots

    slots = (
        _slot(Weekday.MONDAY, TrainingStimulus.AEROBIC_EASY),
        _slot(Weekday.WEDNESDAY, TrainingStimulus.THRESHOLD),
        _slot(Weekday.FRIDAY, TrainingStimulus.DOWNHILL_SPECIFICITY),
        _slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE),
    )

    def kept(minutes):
        return [slot.day for slot in _keep_most_useful_slots(slots, minutes)]

    assert kept(60) == [Weekday.SUNDAY]
    assert kept(120) == [Weekday.WEDNESDAY, Weekday.SUNDAY]
    assert kept(240) == [Weekday.MONDAY, Weekday.WEDNESDAY, Weekday.SUNDAY]
    assert len(kept(400)) == 4


def test_sv1_running_session_keeps_sv1_durations() -> None:
    """Une sortie rythme ne prend pas la place d'une sortie longue."""

    from datetime import timedelta

    from opencoach.planning.weekly.trail_rotation import running_stimulus
    from opencoach.planning.weekly.variety_rotation import SV1_MAX_MINUTES

    week = next(
        HILL_WEEK + timedelta(weeks=i) for i in range(3)
        if running_stimulus(TrainingPhase.BUILD, HILL_WEEK + timedelta(weeks=i))
        is TrainingStimulus.AEROBIC_ENDURANCE
    )
    slots = (
        _slot(Weekday.WEDNESDAY, TrainingStimulus.THRESHOLD, maximum=120),
        _slot(Weekday.FRIDAY, TrainingStimulus.UPHILL_THRESHOLD),
        _slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE),
    )
    result = apply_trail_rotation(
        week_start=week, phase=TrainingPhase.BUILD, slots=slots,
        race_name="Trail", light_week=False,
    )
    sv1 = result.slots[0].intent
    assert sv1.primary_stimulus is TrainingStimulus.AEROBIC_ENDURANCE
    assert sv1.duration_max_minutes == SV1_MAX_MINUTES
