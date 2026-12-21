"""Façon de courir une course de préparation : entraînement, préparation,
répétition générale."""

from dataclasses import replace
from datetime import date, timedelta

from opencoach.models import Race
from opencoach.planning.race_plan import RacePlanInput, build_race_plan
from opencoach.planning.readiness.goals import build_race_readiness_goals
from opencoach.planning.readiness.race_phase import resolve_race_phase
from opencoach.planning.readiness.race_readiness import (
    build_weekly_readiness_target,
    is_training_run,
)
from opencoach.planning.trajectory import race_impact
from opencoach.planning.weekly.training_envelope import TrainingPhase
from test_athlete_capacity import create_metrics as create_history_metrics

RACE_DAY = date(2027, 2, 6)  # samedi
RACE_WEEK = date(2027, 2, 1)


def _race(role=None, priority="training") -> Race:
    return Race(
        id=None, date=RACE_DAY, name="Trail test", location="", race_type="trail",
        priority=priority, distance_km=42.0, elevation_gain_m=1300.0,
        target_time_minutes=360, race_role=role,
    )


def _goals(role):
    return build_race_readiness_goals(primary_race=None, training_races=(_race(role),))


def test_role_reaches_the_readiness_goal_but_never_for_the_primary_race() -> None:
    assert is_training_run(_goals("training")[0])
    assert not is_training_run(_goals("preparation")[0])
    primary = build_race_readiness_goals(primary_race=_race("training", "primary"), training_races=())
    assert not is_training_run(primary[0])


def test_training_run_week_stays_a_working_week() -> None:
    target = build_weekly_readiness_target(
        week_start=RACE_WEEK, ramp_start_week=RACE_WEEK - timedelta(weeks=6),
        goals=_goals("training"), capacity_long_run_minutes=150.0,
    )
    assert target.training_run and not target.race_week
    assert target.long_run_minutes is None
    assert target.volume_factor == 1.0

    prepared = build_weekly_readiness_target(
        week_start=RACE_WEEK, ramp_start_week=RACE_WEEK - timedelta(weeks=6),
        goals=_goals("preparation"), capacity_long_run_minutes=150.0,
    )
    assert prepared.race_week and not prepared.training_run


def test_no_taper_before_and_no_recovery_week_after_a_training_run() -> None:
    for week in (RACE_WEEK - timedelta(weeks=1), RACE_WEEK + timedelta(weeks=1)):
        target = build_weekly_readiness_target(
            week_start=week, ramp_start_week=RACE_WEEK - timedelta(weeks=6),
            goals=_goals("training"), capacity_long_run_minutes=150.0,
        )
        assert target.volume_factor == 1.0
        assert target.focus is None


def test_training_run_does_not_move_the_phase() -> None:
    for weeks_left in (1, 3, 6):
        week = RACE_WEEK - timedelta(weeks=weeks_left)
        assert resolve_race_phase(
            week_start=week, planned_phase=TrainingPhase.BASE,
            goals=_goals("training"), capacity_long_run_minutes=150.0,
        ) is None
    assert resolve_race_phase(
        week_start=RACE_WEEK - timedelta(weeks=3), planned_phase=TrainingPhase.BASE,
        goals=_goals("preparation"), capacity_long_run_minutes=150.0,
    ) is not None


def test_training_run_has_two_easy_days_before_and_after() -> None:
    history = create_history_metrics()
    run = _race("training")
    before = race_impact.build_training_race_protection_dates(race=run, history_metrics=history)
    after = race_impact.build_training_race_recovery_dates(race=run, history_metrics=history)
    assert len(before) <= 2 and len(after) <= 2
    assert not race_impact.build_training_race_events(races=(run,), history_metrics=history)
    prepared = replace(run, race_role="preparation")
    assert race_impact.build_training_race_events(races=(prepared,), history_metrics=history)


def _plan(role):
    return build_race_plan(
        RacePlanInput(
            name="Trail test", date=RACE_DAY, priority="training", distance_km=42,
            elevation_gain_m=1300, target_time_minutes=360, vma_kmh=15, race_role=role,
        ),
        today=date(2026, 12, 6),
    )


def _texts(plan) -> str:
    return " ".join(item for section in plan.sections for item in section.items)


def test_race_plan_speaks_to_the_role() -> None:
    assert "grosse sortie longue" in _texts(_plan("training"))
    assert "Pas d'affûtage" in _texts(_plan("training"))
    assert "Répétition générale" in _texts(_plan("rehearsal"))
    assert "Pars franchement lentement" in _texts(_plan(None))
