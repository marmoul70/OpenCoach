"""Ralentissement en fin de course, mesuré sur les longues sorties."""

import pytest

from opencoach.planning.race_course import CoursePoint, build_course_plan
from opencoach.training.climb_profile import ClimbProfile, build_climb_profile
from opencoach.training.pace_fade import (
    PaceFade,
    build_pace_fade,
    outing_fade_rate,
    second_half_slowdown,
)

from test_climb_profile import _trace


def outing(minutes, slowdown):
    """Tronçons d'1 min, allure en baisse régulière ; ``slowdown`` = total."""

    return [(1.0, 0.17 / (1 + slowdown * index / minutes)) for index in range(minutes)]


def test_regular_slowdown_is_found_back() -> None:
    fade = build_pace_fade([outing_fade_rate(outing(200, 0.20))] * 3)
    assert fade.at(200) == pytest.approx(0.20, abs=0.02)
    # Course plus longue : on ralentit davantage, sans s'emballer.
    assert fade.at(200) < fade.at(360) < 0.30
    assert fade.at(1200) == 0.30


def test_steep_second_half_is_not_a_slowdown() -> None:
    hilly = _trace([
        (12000, 0.0, 1.0), (1500, 0.09, 2.0), (1500, -0.09, 0.9),
        (6000, 0.0, 1.0), (3000, 0.09, 2.0), (3000, -0.09, 0.9),
    ], flat_pace=6.5)
    assert abs(build_climb_profile([hilly] * 3).fade.rate) < 0.02


def test_needs_three_long_outings_and_a_long_race() -> None:
    assert outing_fade_rate(outing(140, 0.2)) is None
    assert build_pace_fade([0.1, 0.1, None]) is None
    assert PaceFade(0.1, 4).at(120) is None
    # Sorties finies plus vite : la course garde un petit ralentissement.
    assert PaceFade(-0.05, 4).at(300) == 0.05


def _course():
    return [CoursePoint(45 + index / 1000, 6.0, index * 100.0, 300.0) for index in range(401)]


def test_passages_move_but_not_the_finish() -> None:
    usual = ClimbProfile(factors={}, activity_count=4)
    fading = ClimbProfile(factors={}, activity_count=4, fade=PaceFade(0.1, 4))
    before = build_course_plan(_course(), [], total_minutes=360, climb_profile=usual)
    after = build_course_plan(_course(), [], total_minutes=360, climb_profile=fading)
    assert before.slowdown_percent is None
    assert after.slowdown_percent == round(second_half_slowdown(0.1 * 6**0.5) * 100) == 12
    assert after.slowdown_outing_count == 4
    assert after.sections[0].minutes < before.sections[0].minutes
    assert after.sections[-1].arrival_minutes == before.sections[-1].arrival_minutes
    short = build_course_plan(_course(), [], total_minutes=120, climb_profile=fading)
    assert short.slowdown_percent is None
