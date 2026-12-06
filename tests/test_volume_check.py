from datetime import date
from uuid import uuid4

from opencoach.coaching.volume_check import (
    build_weekly_volume_status,
    format_volume_overrun_message,
)
from opencoach.models import TrainingSession, WeeklyTrainingPlan


WEEK = date(2027, 1, 4)


def _session(day: int, minutes: int, kind="aerobic_easy", status="planned"):
    return TrainingSession(
        id=uuid4(),
        date=date(2027, 1, 4 + day),
        type=kind,
        sport_type="Run",
        title=kind,
        description="",
        duration_minutes=minutes,
        status=status,
    )


def _plan(decision=None) -> WeeklyTrainingPlan:
    return WeeklyTrainingPlan(
        id=uuid4(),
        athlete_profile_id=uuid4(),
        week_start=WEEK,
        week_end=date(2027, 1, 10),
        phase="build",
        week_type="loading",
        phase_week_index=1,
        target_load=None,
        load_min=None,
        load_max=None,
        reference_duration_minutes=None,
        target_duration_minutes=None,
        long_endurance_reference_minutes=None,
        schedule_pressure="normal",
        athlete_schedule_constrained=False,
        volume_decision=decision,
    )


SESSIONS = (
    _session(0, 60, "threshold"),
    _session(2, 60),
    _session(4, 60),
    _session(6, 200, "long_endurance"),
    _session(3, 90, status="skipped"),
)


def test_overrun_requires_a_decision() -> None:
    status = build_weekly_volume_status(
        week_start=date(2027, 1, 6),
        declared_minutes=300,
        sessions=SESSIONS,
        plan=_plan(),
    )
    assert status.week_start == WEEK
    assert status.planned_minutes == 380
    assert status.long_run_minutes == 200
    assert status.overrun
    assert status.overrun_minutes == 80
    assert status.requires_decision
    message = format_volume_overrun_message(status)
    assert "6 h 20" in message and "5 h" in message


def test_accepted_overrun_no_longer_requires_a_decision() -> None:
    status = build_weekly_volume_status(
        week_start=WEEK,
        declared_minutes=300,
        sessions=SESSIONS,
        plan=_plan("accepted"),
    )
    assert status.overrun
    assert not status.requires_decision
    assert format_volume_overrun_message(status) is None


def test_small_overrun_is_tolerated() -> None:
    status = build_weekly_volume_status(
        week_start=WEEK,
        declared_minutes=350,
        sessions=SESSIONS,
        plan=_plan(),
    )
    assert not status.overrun
    assert status.overrun_minutes == 0


def test_no_declared_volume_means_no_overrun() -> None:
    status = build_weekly_volume_status(
        week_start=WEEK,
        declared_minutes=None,
        sessions=SESSIONS,
        plan=_plan(),
    )
    assert not status.overrun
    assert not status.requires_decision
