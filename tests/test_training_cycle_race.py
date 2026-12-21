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
