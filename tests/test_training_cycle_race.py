"""Semaine allégée et course proche : la course sert de décharge."""

from datetime import date

from opencoach.coaching.training_cycle import loading_weeks_before_race

MONDAY = date(2027, 1, 18)


def test_no_planned_light_week_when_a_race_comes_within_three_weeks() -> None:
    # Course le samedi de la semaine d'après la suivante (J+19).
    assert loading_weeks_before_race(3, MONDAY, (date(2027, 2, 6),)) == 0
    # Semaine d'avant-course et semaine de course.
    assert loading_weeks_before_race(4, date(2027, 1, 25), (date(2027, 2, 6),)) == 0
    assert loading_weeks_before_race(5, date(2027, 2, 1), (date(2027, 2, 6),)) == 0


def test_cycle_unchanged_when_the_race_is_far_or_past() -> None:
    assert loading_weeks_before_race(3, MONDAY, (date(2027, 2, 8),)) == 3
    assert loading_weeks_before_race(3, MONDAY, (date(2027, 1, 10),)) == 3
    assert loading_weeks_before_race(2, MONDAY, ()) == 2


def test_maintenance_trajectory_unloads_with_the_race_not_before() -> None:
    from opencoach.planning.trajectory.general_development import (
        build_general_development_trajectory,
    )

    start = date(2026, 12, 28)
    weeks = build_general_development_trajectory(
        planning_date=start,
        baseline_load=500.0,
        baseline_duration_minutes=300.0,
        loading_weeks_since_recovery=1,
        race_dates=(date(2027, 2, 6),),
    ).weeks
    types = {week.week_start: week.week_type.value for week in weeks}

    # Sans la course, la semaine allégée tomberait le 18 janvier.
    assert types[date(2027, 1, 18)] == "loading"
    assert types[date(2027, 1, 25)] == "loading"
    # Semaine qui suit la course : récupération.
    assert types[date(2027, 2, 8)] == "recovery"


def test_race_trajectory_skips_planned_light_week_before_a_training_race() -> None:
    from opencoach.planning.trajectory.multi_week_builder import (
        build_multi_week_trajectory,
    )

    kwargs = dict(
        planning_date=date(2027, 1, 4),
        target_race_date=date(2027, 5, 7),
        baseline_load=500.0,
        baseline_duration_minutes=300.0,
        loading_weeks_since_recovery=2,
    )
    plain = build_multi_week_trajectory(**kwargs).weeks
    with_race = build_multi_week_trajectory(**kwargs, race_dates=(date(2027, 1, 30),)).weeks

    def light_weeks(weeks, until):
        return [w.week_start for w in weeks if w.week_start <= until and w.week_type.value == "recovery"]

    assert light_weeks(plain, date(2027, 1, 25))
    # Course le 30 janvier : pas de semaine allégée planifiée dans les trois semaines avant.
    assert not [d for d in light_weeks(with_race, date(2027, 1, 25)) if d >= date(2027, 1, 10)]
