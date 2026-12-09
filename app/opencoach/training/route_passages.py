"""Passages répétés : mêmes montées, descentes et boucles d'une sortie à l'autre.

Une montée détectée sur une sortie est retrouvée sur une autre quand la
trace passe à moins de ``POINT_TOLERANCE_M`` de son départ puis de son
arrivée, dans le même sens, avec une distance parcourue proche. Une
boucle est « la même » quand départ, arrivée, distance totale et trois
points intermédiaires (25 %, 50 %, 75 %) concordent.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

POINT_TOLERANCE_M = 30.0
SEGMENT_DISTANCE_RATIO = (0.8, 1.25)
ROUTE_TOLERANCE_M = 150.0
ROUTE_DISTANCE_RATIO = 0.07
ROUTE_CHECKPOINTS = (0.25, 0.5, 0.75)


@dataclass(frozen=True)
class Track:
    """Trace GPS alignée (points sans position ni temps retirés)."""

    activity_id: str
    latitudes: tuple[float, ...]
    longitudes: tuple[float, ...]
    times: tuple[float, ...]
    distances: tuple[float, ...]

    def __len__(self) -> int:
        return len(self.times)


def build_track(activity_id: str, latitudes, longitudes, times, distances) -> Track | None:
    lat_out, lon_out, time_out, dist_out = [], [], [], []
    for lat, lon, t, d in zip(latitudes, longitudes, times, distances):
        if lat in (None, 0) or lon in (None, 0) or t is None or d is None:
            continue
        if time_out and (t < time_out[-1] or d < dist_out[-1]):
            continue
        lat_out.append(float(lat))
        lon_out.append(float(lon))
        time_out.append(float(t))
        dist_out.append(float(d))
    if len(time_out) < 10:
        return None
    return Track(activity_id, tuple(lat_out), tuple(lon_out), tuple(time_out), tuple(dist_out))


def distance_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distance approchée (projection équirectangulaire), suffisante sous quelques km."""

    x = math.radians(lon2 - lon1) * math.cos(math.radians((lat1 + lat2) / 2))
    y = math.radians(lat2 - lat1)
    return math.hypot(x, y) * 6_371_000


def index_at_distance(track: Track, meters: float) -> int:
    for index, value in enumerate(track.distances):
        if value >= meters:
            return index
    return len(track) - 1


def _near(track: Track, index: int, point: tuple[float, float], tolerance: float) -> float | None:
    gap = distance_m(track.latitudes[index], track.longitudes[index], point[0], point[1])
    return gap if gap <= tolerance else None


def _passes_near(track: Track, point: tuple[float, float], tolerance: float, start: int = 0) -> list[int]:
    """Indice le plus proche de ``point`` pour chaque passage à proximité."""

    passes: list[int] = []
    best: tuple[float, int] | None = None
    for index in range(start, len(track)):
        gap = _near(track, index, point, tolerance)
        if gap is not None:
            if best is None or gap < best[0]:
                best = (gap, index)
        elif best is not None:
            passes.append(best[1])
            best = None
    if best is not None:
        passes.append(best[1])
    return passes


def segment_duration(
    track: Track,
    start: tuple[float, float],
    end: tuple[float, float],
    expected_distance_m: float,
) -> float | None:
    """Temps le plus court entre ``start`` et ``end`` sur cette trace, ou None."""

    low, high = (expected_distance_m * ratio for ratio in SEGMENT_DISTANCE_RATIO)
    best: float | None = None
    for first in _passes_near(track, start, POINT_TOLERANCE_M):
        for last in _passes_near(track, end, POINT_TOLERANCE_M, first + 1):
            travelled = track.distances[last] - track.distances[first]
            if travelled > high:
                break
            if travelled >= low:
                duration = track.times[last] - track.times[first]
                if duration > 0 and (best is None or duration < best):
                    best = duration
                break
    return best


def _point_at_fraction(track: Track, fraction: float) -> tuple[float, float]:
    index = index_at_distance(track, track.distances[0] + (track.distances[-1] - track.distances[0]) * fraction)
    return track.latitudes[index], track.longitudes[index]


def same_route(reference: Track, other: Track) -> bool:
    """Même boucle : départ, arrivée, distance et points intermédiaires concordants."""

    ref_length = reference.distances[-1] - reference.distances[0]
    other_length = other.distances[-1] - other.distances[0]
    if ref_length <= 0 or abs(other_length - ref_length) > ref_length * ROUTE_DISTANCE_RATIO:
        return False
    for fraction in (0.0, *ROUTE_CHECKPOINTS, 1.0):
        a = _point_at_fraction(reference, fraction)
        b = _point_at_fraction(other, fraction)
        if distance_m(a[0], a[1], b[0], b[1]) > ROUTE_TOLERANCE_M:
            return False
    return True


def bounding_box_contains(box: tuple[float, float, float, float], point: tuple[float, float], margin_deg: float = 0.0005) -> bool:
    min_lat, max_lat, min_lon, max_lon = box
    return (min_lat - margin_deg <= point[0] <= max_lat + margin_deg
            and min_lon - margin_deg <= point[1] <= max_lon + margin_deg)
