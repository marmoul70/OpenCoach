from datetime import date

from opencoach.planning.readiness.goals import (
    build_race_readiness_goals,
)
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
    build_weekly_readiness_target,
    estimate_race_duration_minutes,
    long_run_elevation_gain_m,
    peak_long_run_minutes,
    peak_week_start,
)


def _goal(**overrides) -> RaceReadinessGoal:
    values = dict(
        race_id="r1",
        name="Trail test",
        race_date=date(2027, 2, 6),
        distance_km=42.0,
        elevation_gain_m=1300.0,
        target_time_minutes=360.0,
        primary=False,
    )
    values.update(overrides)
    return RaceReadinessGoal(**values)


def test_duration_uses_target_time_then_km_effort() -> None:
    assert estimate_race_duration_minutes(_goal()) == 360.0
    trail = _goal(target_time_minutes=None)
    # 42 km + 13 km-effort de D+, allure trail 8 min.
    assert estimate_race_duration_minutes(trail) == 55.0 * 8.0
    road = _goal(elevation_gain_m=100.0, target_time_minutes=None)
    assert estimate_race_duration_minutes(road) == 43.0 * 6.0


def test_primary_race_needs_a_longer_peak_than_training_race() -> None:
    assert peak_long_run_minutes(_goal()) == 200.0
    assert peak_long_run_minutes(_goal(primary=True)) == 235.0
    short = _goal(distance_km=10.0, target_time_minutes=50.0)
    assert peak_long_run_minutes(short) == 60.0


def test_peak_week_is_three_weeks_before_long_races() -> None:
    assert peak_week_start(_goal()) == date(2027, 1, 11)


def test_long_run_elevation_is_prorated() -> None:
    # 1300 m × (180 / 360) × 0,7 = 455 m → arrondi à 450 m.
    assert long_run_elevation_gain_m(_goal(), 180.0) == 450.0
    assert long_run_elevation_gain_m(_goal(elevation_gain_m=None), 180.0) is None


def test_long_run_progresses_towards_the_training_race() -> None:
    goals = (_goal(),)
    first = build_weekly_readiness_target(
        week_start=date(2026, 12, 7),
        ramp_start_week=date(2026, 12, 7),
        goals=goals,
        capacity_long_run_minutes=110.0,
    )
    later = build_weekly_readiness_target(
        week_start=date(2026, 12, 21),
        ramp_start_week=date(2026, 12, 7),
        goals=goals,
        capacity_long_run_minutes=110.0,
    )
    assert first.focus is goals[0]
    assert 110.0 < first.long_run_minutes < later.long_run_minutes <= 200.0
    assert first.weekly_minutes_floor == first.long_run_minutes / 0.5
    assert first.long_run_elevation_gain_m is not None


def test_recovery_week_shortens_the_long_run() -> None:
    kwargs = dict(
        week_start=date(2026, 12, 28),
        ramp_start_week=date(2026, 12, 7),
        goals=(_goal(),),
        capacity_long_run_minutes=110.0,
    )
    loading = build_weekly_readiness_target(**kwargs)
    recovery = build_weekly_readiness_target(**kwargs, recovery_week=True)
    assert recovery.long_run_minutes < loading.long_run_minutes


def test_taper_after_peak_and_race_week_without_long_run() -> None:
    goals = (_goal(),)
    taper = build_weekly_readiness_target(
        week_start=date(2027, 1, 25),
        ramp_start_week=date(2026, 12, 7),
        goals=goals,
        capacity_long_run_minutes=110.0,
    )
    # Dernier week-end avant la course : 1 h 30 au plus, volume réduit.
    assert taper.long_run_minutes == 90.0
    assert taper.volume_factor == 0.75
    race_week = build_weekly_readiness_target(
        week_start=date(2027, 2, 1),
        ramp_start_week=date(2026, 12, 7),
        goals=goals,
        capacity_long_run_minutes=110.0,
    )
    assert race_week.race_week
    assert race_week.long_run_minutes is None


def test_no_target_without_upcoming_race() -> None:
    target = build_weekly_readiness_target(
        week_start=date(2027, 3, 1),
        ramp_start_week=date(2026, 12, 7),
        goals=(_goal(),),
        capacity_long_run_minutes=110.0,
    )
    assert target.focus is None
    assert target.long_run_minutes is None


class _Race:
    def __init__(self, race_id, race_date, distance_km, priority, status="planned"):
        self.id = race_id
        self.name = race_id
        self.date = race_date
        self.distance_km = distance_km
        self.elevation_gain_m = 500.0
        self.target_time_minutes = None
        self.priority = priority
        self.status = status


def test_goals_include_every_planned_race_sorted_by_date() -> None:
    primary = _Race("objectif", date(2027, 5, 7), 46.0, "primary")
    goals = build_race_readiness_goals(
        primary_race=primary,
        training_races=(
            _Race("prepa-2", date(2027, 3, 14), 42.0, "training"),
            _Race("prepa-1", date(2027, 2, 6), 42.0, "training"),
            _Race("annulee", date(2027, 4, 1), 20.0, "training", "cancelled"),
            _Race("sans-distance", date(2027, 4, 2), None, "training"),
        ),
    )
    assert [goal.race_id for goal in goals] == ["prepa-1", "prepa-2", "objectif"]
    assert [goal.primary for goal in goals] == [False, False, True]


def test_week_after_a_race_is_a_recovery_week() -> None:
    first = _goal(race_id="a", race_date=date(2027, 2, 6))
    second = _goal(
        race_id="b",
        name="Suivante",
        race_date=date(2027, 3, 14),
        elevation_gain_m=1550.0,
    )
    target = build_weekly_readiness_target(
        week_start=date(2027, 2, 8),
        ramp_start_week=date(2026, 12, 7),
        goals=(first, second),
        capacity_long_run_minutes=110.0,
    )
    assert target.focus is second
    assert target.long_run_minutes == 120.0
    assert target.weekly_minutes_floor == 200.0
    assert any("Semaine qui suit" in note for note in target.notes)


def test_goals_use_the_athlete_history_when_no_target_is_set() -> None:
    race = _Race("prepa", date(2027, 2, 6), 42.0, "training")
    goals = build_race_readiness_goals(
        primary_race=None, training_races=(race,), expected_minutes=lambda item: 300.0
    )
    assert estimate_race_duration_minutes(goals[0]) == 300.0
    # Le temps cible de l'athlète passe toujours en premier.
    race.target_time_minutes = 360
    goals = build_race_readiness_goals(
        primary_race=None, training_races=(race,), expected_minutes=lambda item: 300.0
    )
    assert estimate_race_duration_minutes(goals[0]) == 360.0
