"""Rythme de la charge : ACWR, monotonie, garde-fou du planning."""

from dataclasses import dataclass, field

from opencoach.planning.trajectory.service import _apply_load_ramp_guard
from opencoach.training.load_monitoring import (
    acwr_level,
    assess_load,
    monotony,
    week_cap_minutes,
)


def test_acwr_levels_follow_the_usual_zones() -> None:
    assert acwr_level(0.7) == "low"
    assert acwr_level(1.0) == "ok"
    assert acwr_level(1.4) == "high"
    assert acwr_level(1.6) == "danger"
    assert acwr_level(None) == "unknown"


def test_monotony_is_high_when_every_day_looks_the_same() -> None:
    assert monotony([50, 52, 48, 50, 51, 49, 50]) > 2
    assert monotony([0, 120, 0, 60, 0, 30, 200]) < 2
    assert monotony([0] * 7) is None


def test_assessment_says_what_to_do() -> None:
    result = assess_load(atl=99.0, ctl=64.0, last_7_daily_loads=[0, 120, 0, 90, 60, 0, 200])
    assert result.acwr == 1.55 and result.acwr_level == "danger"
    assert "faciles" in result.message
    calm = assess_load(atl=60.0, ctl=60.0, last_7_daily_loads=[50, 52, 48, 50, 51, 49, 50])
    assert calm.acwr_level == "ok" and calm.monotony_high
    assert "se ressemblent" in calm.message


def test_week_cap_is_one_point_three_times_the_last_four_weeks() -> None:
    assert week_cap_minutes(200.0) == 260.0
    assert week_cap_minutes(30.0) is None
    assert week_cap_minutes(None) is None


@dataclass(frozen=True)
class _Envelope:
    target_duration_minutes: float | None
    long_endurance_reference_minutes: float | None = None
    long_run_elevation_gain_m: float | None = None
    notes: tuple[str, ...] = field(default_factory=tuple)


@dataclass(frozen=True)
class _Coaching:
    envelope: _Envelope


def test_guard_caps_a_big_week_after_a_break() -> None:
    coaching = _Coaching(_Envelope(330.0, long_endurance_reference_minutes=150.0, long_run_elevation_gain_m=400.0))
    capped = _apply_load_ramp_guard(coaching=coaching, chronic_weekly_minutes=180.0)
    assert capped.envelope.target_duration_minutes == 230.0
    assert capped.envelope.long_endurance_reference_minutes == 100.0
    assert capped.envelope.long_run_elevation_gain_m < 400.0
    assert "Reprise progressive" in capped.envelope.notes[-1]


def test_guard_leaves_a_normal_progression_alone() -> None:
    coaching = _Coaching(_Envelope(330.0))
    assert _apply_load_ramp_guard(coaching=coaching, chronic_weekly_minutes=300.0) is coaching
