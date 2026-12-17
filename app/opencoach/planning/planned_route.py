"""Parcours dessiné par l'athlète : points, tronçons, import et export GPX.

Un parcours est une suite de points posés sur la carte, reliés par des
tronçons. Chaque tronçon garde sa trace : modifier un point ne refait
que ses deux voisins, le reste d'un GPX importé ne bouge pas.
"""

from __future__ import annotations

import re
import unicodedata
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
    anchors, legs = split_track(
        [(point.latitude, point.longitude, point.elevation_m) for point in course.points],
        max_anchors=_MAX_ANCHORS,
    )
    return ImportedRoute(name=course.name, anchors=anchors, legs=legs, waypoints=course.waypoints)


def split_track(
    track: list[TrackPoint],
    *,
    max_anchors: int,
) -> tuple[list[tuple[float, float]], list[list[TrackPoint]]]:
    """Trace coupée en tronçons réguliers, modifiables un par un."""

    distances = [0.0]
    for previous, current in zip(track, track[1:]):
        distances.append(distances[-1] + haversine_m(previous[0], previous[1], current[0], current[1]))
    spacing = max(_MIN_ANCHOR_SPACING_M, distances[-1] / max_anchors)
    cuts = [0]
    for index, distance in enumerate(distances):
        if distance - distances[cuts[-1]] >= spacing:
            cuts.append(index)
    last = len(track) - 1
    # Pas de dernier tronçon minuscule.
    if len(cuts) > 1 and distances[last] - distances[cuts[-1]] < spacing / 2:
        cuts.pop()
    if cuts[-1] != last:
        cuts.append(last)
    return (
        [(track[cut][0], track[cut][1]) for cut in cuts],
        [track[start : end + 1] for start, end in zip(cuts, cuts[1:])],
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


def gpx_file_name(name: str) -> str:
    """« Tour du lac » → « tour-du-lac.gpx »."""

    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return (re.sub(r"[^A-Za-z0-9]+", "-", ascii_name).strip("-").lower() or "parcours") + ".gpx"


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
