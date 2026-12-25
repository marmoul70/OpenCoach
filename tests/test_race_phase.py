"""Courses de préparation : phase des séances, affûtage et sortie longue."""

from datetime import date, timedelta

import pytest

from opencoach.planning.readiness.race_phase import resolve_race_phase
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
    build_weekly_readiness_target,
)
from opencoach.planning.weekly.training_envelope import TrainingPhase

RACE_WEEK = date(2027, 2, 1)
TRAIL = RaceReadinessGoal(
    race_id="r1", name="Trail de préparation", race_date=date(2027, 2, 6),
    distance_km=42.0, elevation_gain_m=1300.0, target_time_minutes=360.0,
)
SHORT = RaceReadinessGoal(
    race_id="r2", name="10 km", race_date=date(2027, 2, 6),
    distance_km=10.0, target_time_minutes=50.0,
)


def _phase(weeks_left: int, *, race=TRAIL, planned=TrainingPhase.BASE, capacity=150.0):
    result = resolve_race_phase(
        week_start=RACE_WEEK - timedelta(weeks=weeks_left),
        planned_phase=planned,
        goals=(race,),
        capacity_long_run_minutes=capacity,
    )
    return (result.phase.value, result.week_index) if result else None


@pytest.mark.parametrize(("weeks_left", "expected"), [
    (8, None), (7, ("build", 1)), (5, ("build", 3)), (4, ("specific", 1)),
    (2, ("specific", 3)), (1, ("specific", 4)), (0, ("taper", 1)),
])
def test_training_race_gets_its_own_preparation(weeks_left, expected):
    assert _phase(weeks_left) == expected


def test_short_race_has_a_shorter_preparation_without_taper():
    assert _phase(5, race=SHORT) is None
    assert _phase(4, race=SHORT) == ("build", 1)
    assert _phase(1, race=SHORT) == ("specific", 2)


def test_season_phase_is_never_moved_back():
    assert _phase(6, planned=TrainingPhase.SPECIFIC) is None
    assert _phase(1, planned=TrainingPhase.TAPER) is None
    assert _phase(3, planned=TrainingPhase.RETURN_TO_TRAINING) is None


def test_primary_race_keeps_the_season_phases():
    primary = RaceReadinessGoal(
        race_id="r3", name="Objectif", race_date=date(2027, 2, 6),
        distance_km=42.0, primary=True,
    )
    assert _phase(3, race=primary) is None


def test_no_specific_work_when_long_runs_are_still_too_short():
    # Retour de blessure : on reconstruit, seul l'affûtage reste.
    assert _phase(3, capacity=60.0) is None
    assert _phase(1, capacity=60.0) is None
    assert _phase(0, capacity=60.0) == ("taper", 1)


def test_long_run_grows_by_ten_percent_and_announces_a_reachable_goal():
    target = build_weekly_readiness_target(
        week_start=date(2026, 12, 14),
        ramp_start_week=date(2026, 12, 14),
        goals=(TRAIL,),
        capacity_long_run_minutes=126.0,
    )
    assert target.long_run_minutes == 140.0
    assert "objectif 3 h 20" not in " ".join(target.notes[:1])
    assert "progression est plafonnée" in " ".join(target.notes)


def test_course_longue_meme_quand_la_forme_progresse():
    # 21 km et 800 m D+ sans temps visé : barème 3 h 52. L'estimation personnelle
    # passe sous 2 h 30 quand l'athlète progresse : la phase ne doit pas reculer.
    from dataclasses import replace

    race = RaceReadinessGoal(race_id="r3", name="Trail court", race_date=date(2027, 2, 6), distance_km=21.0, elevation_gain_m=800.0)
    slow, fast = replace(race, expected_minutes=160.0), replace(race, expected_minutes=140.0)
    assert _phase(5, race=slow) == _phase(5, race=fast) == ("build", 3)
    # Un temps visé par l'athlète reste prioritaire.
    assert _phase(5, race=replace(race, target_time_minutes=120.0)) is None
