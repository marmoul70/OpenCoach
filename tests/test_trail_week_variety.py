"""Semaine de trail : D+ de la semaine, lignes droites, renforcement par phase."""

from datetime import date

from opencoach.planning.readiness.race_readiness import RaceReadinessGoal
from opencoach.planning.readiness.weekly_vertical import (
    easy_run_elevation,
    weekly_elevation_target,
)
from opencoach.planning.sessions.intent import (
    SessionIntent,
    SessionIntentImportance,
)
from opencoach.planning.stimulus.phase_prescription import (
    build_phase_stimulus_prescription,
)
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday
from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.planning.weekly.variety_rotation import add_strides

TRAIL = RaceReadinessGoal(
    race_id="r1", name="Trail", race_date=date(2027, 5, 7),
    distance_km=46.0, elevation_gain_m=1500.0, target_time_minutes=360.0,
)
ROAD = RaceReadinessGoal(
    race_id="r2", name="10 km", race_date=date(2027, 5, 7),
    distance_km=10.0, target_time_minutes=50.0,
)


def _slot(day, stimulus, maximum=60):
    return WeeklySessionIntentSlot(
        slot_id=f"{day.value}-{stimulus.value}",
        day=day,
        intent=SessionIntent(
            primary_stimulus=stimulus,
            secondary_stimuli=(),
            importance=SessionIntentImportance.SUPPORT,
            specificity=SpecificityLevel.MODERATE,
            substitution=SubstitutionPolicy.ALLOWED,
            preferred_modalities=(TrainingModality.RUNNING,),
            required_modalities=(),
            duration_min_minutes=min(30, maximum),
            duration_max_minutes=maximum,
        ),
        fatigue_budget=FatigueBudget.LOW,
    )


def test_weekly_elevation_ramps_toward_the_race_ratio() -> None:
    values = [
        weekly_elevation_target(TRAIL, running_minutes=300, phase=phase, light_week=False)
        for phase in (TrainingPhase.BASE, TrainingPhase.BUILD, TrainingPhase.SPECIFIC)
    ]
    assert values == sorted(values) and values[0] < values[-1]
    # 1 500 m en 6 h = 4,17 m/min ; 90 % sur 300 min ≈ 1 125 m.
    assert values[-1] == 1100.0


def test_no_weekly_elevation_for_a_road_race_or_in_taper() -> None:
    assert weekly_elevation_target(ROAD, running_minutes=300, phase=TrainingPhase.SPECIFIC, light_week=False) is None
    assert weekly_elevation_target(TRAIL, running_minutes=300, phase=TrainingPhase.TAPER, light_week=False) is None


def test_light_week_keeps_half_the_elevation() -> None:
    light = weekly_elevation_target(TRAIL, running_minutes=300, phase=TrainingPhase.SPECIFIC, light_week=True)
    assert light == 600.0


def test_easy_run_takes_what_the_long_run_and_hills_leave() -> None:
    per_run = easy_run_elevation(
        weekly_target_m=1100.0, long_run_elevation_m=500.0,
        hill_sessions=1, easy_runs_minutes=(45.0,),
    )
    # 1 100 − 500 − 250 = 350, borné à 3,5 m/min sur 45 min = 157 → 150.
    assert per_run == 150.0
    assert easy_run_elevation(
        weekly_target_m=600.0, long_run_elevation_m=500.0,
        hill_sessions=1, easy_runs_minutes=(45.0,),
    ) is None


def test_one_easy_run_per_loading_week_ends_with_strides() -> None:
    slots = (
        _slot(Weekday.TUESDAY, TrainingStimulus.THRESHOLD),
        _slot(Weekday.FRIDAY, TrainingStimulus.AEROBIC_EASY),
        _slot(Weekday.SATURDAY, TrainingStimulus.AEROBIC_EASY),
    )
    marked = add_strides(slots, phase=TrainingPhase.BUILD, light_week=False)
    assert [slot.strides for slot in marked] == [False, True, False]
    assert add_strides(slots, phase=TrainingPhase.BUILD, light_week=True) == slots
    assert add_strides(slots, phase=TrainingPhase.TAPER, light_week=False) == slots


def test_strides_need_a_long_enough_easy_run() -> None:
    slots = (_slot(Weekday.FRIDAY, TrainingStimulus.AEROBIC_EASY, maximum=20),)
    assert add_strides(slots, phase=TrainingPhase.BUILD, light_week=False) == slots


def _strength_minutes(phase):
    prescription = build_phase_stimulus_prescription(phase)
    requirement = next(
        item for item in prescription.requirements
        if item.stimulus is TrainingStimulus.STRENGTH_LOWER_BODY
    )
    return requirement.duration_min_minutes, requirement.duration_max_minutes


def test_strength_is_solid_in_winter_and_maintained_before_races() -> None:
    assert _strength_minutes(TrainingPhase.BASE) == (35, 45)
    assert _strength_minutes(TrainingPhase.BUILD) == (35, 45)
    assert _strength_minutes(TrainingPhase.SPECIFIC) == (20, 30)
