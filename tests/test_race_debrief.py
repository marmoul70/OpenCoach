from datetime import date

import pytest

from opencoach.planning.race_course import build_course_plan, parse_gpx
from opencoach.planning.race_debrief import RaceDebriefInput, build_race_debrief

from test_race_course import _gpx


RACE_DAY = date(2027, 2, 6)


def _streams(minutes_per_km: list[float]) -> tuple[tuple[float, ...], tuple[float, ...]]:
    """Un point tous les 100 m, allure donnée par kilomètre."""

    distances = [0.0]
    times = [0.0]
    for km_pace in minutes_per_km:
        for _ in range(10):
            distances.append(distances[-1] + 100)
            times.append(times[-1] + km_pace * 6)
    return tuple(distances), tuple(times)


def _input(**overrides) -> RaceDebriefInput:
    values = dict(
        race_date=RACE_DAY,
        priority="training",
        target_minutes=120,
        estimate_min_minutes=110,
        estimate_max_minutes=130,
        moving_minutes=115,
        elapsed_minutes=121,
        distance_km=20,
        elevation_gain_m=800,
    )
    values.update(overrides)
    return RaceDebriefInput(**values)


def test_target_beaten_with_stops_and_recovery():
    debrief = build_race_debrief(_input())

    assert debrief.verdict == "ahead"
    assert debrief.delta_target_minutes == -5
    assert debrief.headline == "Objectif battu : 1 h 55 pour 2 h visées (5 min de mieux)."
    assert debrief.stop_minutes == 6
    # 20 km + 800 m = 28 km-effort → 4 jours faciles.
    assert debrief.recovery.easy_days == 4
    assert debrief.recovery.intensity_from == date(2027, 2, 11)
    assert "11 février" in debrief.recovery.items[1]
    assert any("Arrêts : 6 min" in item for item in debrief.highlights)


def test_on_target_and_behind():
    assert build_race_debrief(_input(moving_minutes=122)).verdict == "on_target"
    behind = build_race_debrief(_input(moving_minutes=140, elapsed_minutes=None))
    assert behind.verdict == "behind"
    assert "20 min de plus" in behind.headline
    # Plus de 10 % au-delà de l'objectif : un jour de plus.
    assert behind.recovery.easy_days == 5


def test_without_target_uses_estimate_and_without_time_asks_for_it():
    faster = build_race_debrief(_input(target_minutes=None, moving_minutes=100))
    assert faster.verdict is None
    assert "plus rapide que l'estimation" in faster.headline

    empty = build_race_debrief(_input(moving_minutes=None, elapsed_minutes=None))
    assert "Associe la sortie" in empty.headline
    assert empty.sections == ()


def test_pacing_detects_a_fast_start():
    distances, times = _streams([5.0] * 10 + [7.0] * 10)
    debrief = build_race_debrief(
        _input(stream_distance_m=distances, stream_time_s=times, moving_minutes=120)
    )

    assert debrief.pacing.first_half_minutes == pytest.approx(50)
    assert debrief.pacing.second_half_minutes == pytest.approx(70)
    assert any("départ était sans doute trop rapide" in item for item in debrief.highlights)


def test_even_pacing_is_praised():
    distances, times = _streams([6.0] * 20)
    debrief = build_race_debrief(
        _input(stream_distance_m=distances, stream_time_s=times, moving_minutes=120)
    )

    assert any("Allure régulière" in item for item in debrief.highlights)


def test_sections_are_compared_with_the_course_plan():
    course = parse_gpx(_gpx())
    planned = build_course_plan(course.points, (), total_minutes=70).sections
    # Montée (km 2 à 5) beaucoup plus lente que prévu, le reste à 5 min/km.
    paces = [5.0, 5.0, 12.0, 12.0, 12.0, 4.0, 4.0, 4.0, 5.0, 5.0]
    distances, times = _streams(paces)
    debrief = build_race_debrief(
        _input(
            distance_km=10,
            elevation_gain_m=300,
            target_minutes=70,
            moving_minutes=times[-1] / 60,
            elapsed_minutes=None,
            planned_sections=planned,
            course_distance_km=course.distance_km,
            stream_distance_m=distances,
            stream_time_s=times,
        )
    )

    kinds = [item.kind for item in debrief.sections]
    assert kinds == ["flat", "climb", "descent", "flat"]
    climb = debrief.sections[1]
    assert climb.actual_minutes == pytest.approx(36, abs=2)
    assert climb.delta_minutes > 3
    assert any("Plus gros retard : montée" in item for item in debrief.highlights)
    assert any("surtout perdu en montée" in item for item in debrief.highlights)


def test_sections_ignored_when_distances_do_not_match():
    course = parse_gpx(_gpx())
    planned = build_course_plan(course.points, (), total_minutes=70).sections
    distances, times = _streams([5.0] * 5)  # 5 km seulement.
    debrief = build_race_debrief(
        _input(
            planned_sections=planned,
            course_distance_km=course.distance_km,
            stream_distance_m=distances,
            stream_time_s=times,
        )
    )

    assert debrief.sections == ()
