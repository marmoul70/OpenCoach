from datetime import date, timedelta
from types import SimpleNamespace

from opencoach.api.coach import _with_race_readiness
from opencoach.planning.readiness.race_readiness import RaceReadinessGoal
from opencoach.schemas.coach import CoachTrajectoryWeekResponse


def _week(start: date, phase: str = "specific", week_type: str = "loading") -> CoachTrajectoryWeekResponse:
    return CoachTrajectoryWeekResponse(
        week_start=start, week_end=start + timedelta(days=6), mode="race", phase=phase,
        week_type=week_type, phase_week_index=1, target_load=300, load_min=250, load_max=350,
    )


def _planning(goal: RaceReadinessGoal):
    return SimpleNamespace(
        race_readiness_goals=(goal,),
        readiness_reference_date=date(2027, 1, 4),
        trajectory_start_date=date(2027, 1, 4),
        long_endurance_reference_minutes=150.0,
        long_run_capacity_minutes=None,
    )


LONG_TRAIL = RaceReadinessGoal(
    race_id="r1", name="Grand Trail", race_date=date(2027, 5, 7), distance_km=46.0, elevation_gain_m=1560.0, primary=True,
)


def test_rehearsal_on_peak_week_and_shocks_two_and_four_weeks_before():
    starts = [date(2027, 3, 8) + timedelta(weeks=i) for i in range(9)]  # 8 mars → 3 mai
    weeks = _with_race_readiness([_week(s) for s in starts], planning_input=_planning(LONG_TRAIL))
    by_start = {w.week_start: w for w in weeks}
    assert [w.week_start for w in weeks if w.long_run_rehearsal] == [date(2027, 4, 12)]
    assert [w.week_start for w in weeks if w.weekend_shock] == [date(2027, 3, 15), date(2027, 3, 29)]
    assert by_start[date(2027, 5, 3)].race_week


def test_no_shock_on_light_week_or_short_race():
    light = _with_race_readiness([_week(date(2027, 3, 29), week_type="recovery")], planning_input=_planning(LONG_TRAIL))
    assert not light[0].weekend_shock
    short = RaceReadinessGoal(race_id="r2", name="10 km", race_date=date(2027, 5, 7), distance_km=10.0, primary=True)
    starts = [date(2027, 3, 8) + timedelta(weeks=i) for i in range(9)]
    weeks = _with_race_readiness([_week(s) for s in starts], planning_input=_planning(short))
    assert not any(w.weekend_shock for w in weeks)
