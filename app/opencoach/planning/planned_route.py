"""Parcours dessiné par l'athlète : points, tronçons, import et export GPX.

Un parcours est une suite de points posés sur la carte, reliés par des
tronçons. Chaque tronçon garde sa trace : modifier un point ne refait
que ses deux voisins, le reste d'un GPX importé ne bouge pas.
"""

from __future__ import annotations

from dataclasses import dataclass
from xml.sax.saxutils import escape, quoteattr

from opencoach.planning.race_course import CourseWaypoint, haversine_m, parse_gpx

# (latitude, longitude, altitude)
TrackPoint = tuple[float, float, float | None]

# Précision gardée d'un GPX importé (lacets de montagne compris).
_IMPORT_STEP_M = 5.0
# Points déplaçables posés sur un GPX importé.
_MIN_ANCHOR_SPACING_M = 400.0
_MAX_ANCHORS = 40
_PREVIEW_POINTS = 80


@dataclass(frozen=True, slots=True)
class ImportedRoute:
    name: str | None
    anchors: list[tuple[float, float]]
    legs: list[list[TrackPoint]]
    waypoints: tuple[CourseWaypoint, ...]


def join_legs(legs: list[list[TrackPoint]]) -> list[TrackPoint]:
    """Trace complète, sans répéter le point commun à deux tronçons."""

    track: list[TrackPoint] = []
    for leg in legs:
        for point in leg:
            if not track or track[-1][:2] != point[:2]:
                track.append(point)
    return track


def import_route(data: bytes) -> ImportedRoute:
    """GPX existant découpé en tronçons modifiables un par un."""

    course = parse_gpx(data, step_m=_IMPORT_STEP_M)
    points = course.points
    spacing = max(_MIN_ANCHOR_SPACING_M, points[-1].distance_m / _MAX_ANCHORS)
    cuts = [0]
    for index, point in enumerate(points):
        if point.distance_m - points[cuts[-1]].distance_m >= spacing:
            cuts.append(index)
    # Pas de dernier tronçon minuscule.
    if len(cuts) > 1 and points[-1].distance_m - points[cuts[-1]].distance_m < spacing / 2:
        cuts.pop()
    if cuts[-1] != len(points) - 1:
        cuts.append(len(points) - 1)
    return ImportedRoute(
        name=course.name,
        anchors=[(points[cut].latitude, points[cut].longitude) for cut in cuts],
        legs=[
            [(point.latitude, point.longitude, point.elevation_m) for point in points[start : end + 1]]
            for start, end in zip(cuts, cuts[1:])
        ],
        waypoints=course.waypoints,
    )


def preview(track: list[TrackPoint]) -> list[list[float]]:
    """Trace allégée pour la vignette de la liste."""

    step = max(1, len(track) // _PREVIEW_POINTS)
    kept = track[::step]
    if kept[-1] != track[-1]:
        kept.append(track[-1])
    return [[round(latitude, 5), round(longitude, 5)] for latitude, longitude, _ in kept]


def straight_points(
    start: tuple[float, float],
    end: tuple[float, float],
    *,
    step_m: float = 50.0,
    maximum: int = 100,
) -> list[tuple[float, float]]:
    """Points réguliers d'une ligne droite, pour en lire l'altitude."""

    distance = haversine_m(*start, *end)
    count = min(maximum, max(2, int(distance // step_m) + 1))
    return [
        (
            round(start[0] + (end[0] - start[0]) * index / (count - 1), 6),
            round(start[1] + (end[1] - start[1]) * index / (count - 1), 6),
        )
        for index in range(count)
    ]


def build_gpx(name: str, track: list[TrackPoint], waypoints: list[dict]) -> str:
    """Fichier GPX 1.1 lisible par COROS, Garmin, Strava…"""

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="OpenCoach" xmlns="http://www.topografix.com/GPX/1/1">',
        f"  <metadata><name>{escape(name)}</name></metadata>",
    ]
    for waypoint in waypoints:
        position = f"lat={quoteattr(str(waypoint['latitude']))} lon={quoteattr(str(waypoint['longitude']))}"
        lines.append(f"  <wpt {position}><name>{escape(str(waypoint['name']))}</name></wpt>")
    lines.append(f"  <trk><name>{escape(name)}</name><trkseg>")
    for latitude, longitude, elevation in track:
        height = f"<ele>{elevation:.1f}</ele>" if elevation is not None else ""
        lines.append(f'    <trkpt lat="{latitude}" lon="{longitude}">{height}</trkpt>')
    lines.append("  </trkseg></trk>")
    lines.append("</gpx>")
    return "\n".join(lines) + "\n"
