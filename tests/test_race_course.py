import math

import pytest

from opencoach.planning.race_course import (
    GpxError,
    PaceContext,
    build_course_plan,
    format_liters,
    format_minutes,
    parse_gpx,
    points_from_json,
    points_to_json,
    waypoint_kind,
)


# 1 km ≈ 0.008993° de latitude.
DEG_PER_KM = 1 / 111.195


def _elevation(km: float) -> float:
    """2 km plats, 3 km de montée (+300 m), 3 km de descente, 2 km plats."""

    if km <= 2:
        return 500
    if km <= 5:
        return 500 + (km - 2) * 100
    if km <= 8:
        return 800 - (km - 5) * 100
    return 500


def _gpx(
    *,
    waypoints: str = "",
    with_elevation: bool = True,
    tag: str = "trkpt",
) -> bytes:
    points = []
    for index in range(0, 1001):
        km = index / 100
        ele = f"<ele>{_elevation(km):.1f}</ele>" if with_elevation else ""
        points.append(
            f'<{tag} lat="{45 + km * DEG_PER_KM:.6f}" lon="3.000000">{ele}</{tag}>'
        )
    body = (
        f"<trk><name>Trail test</name><trkseg>{''.join(points)}</trkseg></trk>"
        if tag == "trkpt"
        else f"<rte><name>Trail test</name>{''.join(points)}</rte>"
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">'
        f"{waypoints}{body}</gpx>"
    ).encode()


def _wpt(name: str, km: float, offset_lon: float = 0.0) -> str:
    return (
        f'<wpt lat="{45 + km * DEG_PER_KM:.6f}" lon="{3 + offset_lon:.6f}">'
        f"<name>{name}</name></wpt>"
    )


def test_parse_gpx_measures_distance_and_elevation():
    course = parse_gpx(_gpx())

    assert course.name == "Trail test"
    assert course.distance_km == pytest.approx(10, abs=0.05)
    assert course.elevation_gain_m == pytest.approx(300, abs=15)
    assert course.elevation_loss_m == pytest.approx(300, abs=15)
    # Rééchantillonné à ~20 m.
    assert 450 <= len(course.points) <= 520


def test_parse_gpx_reads_routes_and_tracks_without_elevation():
    route = parse_gpx(_gpx(tag="rtept"))
    flat = parse_gpx(_gpx(with_elevation=False))

    assert route.distance_km == pytest.approx(10, abs=0.05)
    assert flat.elevation_gain_m is None
    assert flat.points[0].elevation_m is None


def test_parse_gpx_places_waypoints_and_ignores_far_ones():
    course = parse_gpx(
        _gpx(
            waypoints=(
                _wpt("Arrivée", 10)
                + _wpt("Ravito du sommet", 5)
                + _wpt("Refuge lointain", 5, offset_lon=0.05)
            )
        )
    )

    assert [(item.name, item.kind) for item in course.waypoints] == [
        ("Ravito du sommet", "aid"),
        ("Arrivée", "finish"),
    ]
    assert course.waypoints[0].distance_km == pytest.approx(5, abs=0.05)


@pytest.mark.parametrize(
    "data, message",
    [
        (b"", "vide"),
        (b"<html></html>", "pas un GPX"),
        (b"pas du xml", "pas un GPX valide"),
        (
            b'<?xml version="1.0"?><!DOCTYPE gpx [<!ENTITY a "b">]><gpx></gpx>',
            "refusé",
        ),
        (b'<gpx><trk><trkseg><trkpt lat="45" lon="3"/></trkseg></trk></gpx>', "trace"),
    ],
)
def test_parse_gpx_rejects_bad_files(data, message):
    with pytest.raises(GpxError, match=message):
        parse_gpx(data)


def test_course_plan_splits_climb_descent_and_flats():
    course = parse_gpx(_gpx())
    plan = build_course_plan(course.points, course.waypoints, total_minutes=None)

    kinds = [section.kind for section in plan.sections]
    assert kinds == ["flat", "climb", "descent", "flat"]
    climb = plan.sections[1]
    assert climb.start_km == pytest.approx(2, abs=0.3)
    assert climb.end_km == pytest.approx(5, abs=0.3)
    assert climb.elevation_gain_m == pytest.approx(300, abs=20)
    assert climb.average_grade_percent == pytest.approx(10, abs=1.5)
    assert all(section.minutes is None for section in plan.sections)


def test_course_plan_distributes_time_by_effort_and_fatigue():
    course = parse_gpx(_gpx(waypoints=_wpt("Ravito", 5) + _wpt("Arrivée", 10)))
    plan = build_course_plan(
        course.points,
        course.waypoints,
        total_minutes=120,
        context=PaceContext(zone_two_max_bpm=150, zone_three_max_bpm=162, primary=False),
    )

    assert plan.sections[-1].arrival_minutes == pytest.approx(120, abs=0.2)
    assert sum(section.minutes for section in plan.sections) == pytest.approx(120, abs=0.3)
    flat_start, climb, descent, flat_end = plan.sections
    # La montée coûte plus cher que la descente, à distance égale.
    assert climb.minutes > descent.minutes
    # Fatigue : le dernier plat est plus lent que le premier.
    assert flat_end.minutes / flat_end.distance_km > flat_start.minutes / flat_start.distance_km
    assert "162 bpm" in climb.advice
    assert "150 bpm" in flat_start.advice

    aid, finish = plan.waypoints
    assert aid.arrival_minutes == pytest.approx(climb.arrival_minutes, abs=2)
    assert finish.arrival_minutes == pytest.approx(120, abs=0.5)
    assert aid.advice is not None
    assert "jusqu'à l'arrivée" in aid.advice
    assert "L d'eau" in aid.advice
    assert finish.advice is None


def test_long_flat_sections_are_cut():
    points = []
    for index in range(0, 2501):
        km = index / 100
        points.append(f'<trkpt lat="{45 + km * DEG_PER_KM:.6f}" lon="3"><ele>200</ele></trkpt>')
    data = (
        '<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>'
        + "".join(points)
        + "</trkseg></trk></gpx>"
    ).encode()
    course = parse_gpx(data)
    plan = build_course_plan(course.points, (), total_minutes=150)

    assert len(plan.sections) == 4
    assert all(section.kind == "flat" for section in plan.sections)
    assert max(section.distance_km for section in plan.sections) <= 8.0


def test_points_round_trip_json():
    course = parse_gpx(_gpx())
    restored = points_from_json(points_to_json(course.points))

    assert restored == list(course.points)


def test_helpers():
    assert waypoint_kind("Ravitaillement liquide") == "aid"
    assert waypoint_kind("PC 3") == "aid"
    assert waypoint_kind("Départ") == "start"
    assert waypoint_kind("Col de la Croix") == "point"
    assert format_minutes(95) == "1 h 35"
    assert format_minutes(120) == "2 h"
    assert format_minutes(42) == "42 min"
    assert format_liters(850) == "0,8 L"
    assert format_liters(1000) == "1 L"
    assert not math.isnan(len(format_liters(10)))


def test_loop_finish_is_placed_at_the_end():
    points = []
    for index in range(0, 2001):
        angle = 2 * math.pi * index / 2000
        points.append(
            f'<trkpt lat="{45 + 0.02 * math.sin(angle):.6f}" '
            f'lon="{3 + 0.02 * (1 - math.cos(angle)):.6f}"><ele>300</ele></trkpt>'
        )
    data = (
        '<gpx xmlns="http://www.topografix.com/GPX/1/1">'
        '<wpt lat="45" lon="3"><name>Départ</name></wpt>'
        '<wpt lat="45" lon="3"><name>Arrivée</name></wpt>'
        "<trk><trkseg>" + "".join(points) + "</trkseg></trk></gpx>"
    ).encode()
    course = parse_gpx(data)

    start, finish = course.waypoints
    assert (start.kind, start.distance_km) == ("start", 0)
    assert finish.kind == "finish"
    assert finish.distance_km == pytest.approx(course.distance_km, abs=0.1)
