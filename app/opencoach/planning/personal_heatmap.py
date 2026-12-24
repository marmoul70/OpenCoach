"""Carte de chaleur de l'athlète : toutes ses traces, allégées pour la carte (règles pures).

Chaque sortie devient un ou plusieurs tracés (coupés aux trous du GPS), simplifiés
à quelques mètres près (Douglas-Peucker) puis écrits au format « polyline » compact.
Le navigateur les superpose : plus un chemin est parcouru, plus il ressort.
"""

from __future__ import annotations

import math
from collections.abc import Sequence

# Écart toléré au tracé réel : invisible à l'échelle d'une carte de chaleur.
SIMPLIFY_M = 8.0
# Un saut plus long est un trou du GPS (tunnel, montre en pause) : on coupe.
GAP_M = 250.0
_EARTH_M = 6_371_000.0

Point = tuple[float, float]


def _xy(point: Point, origin_lat: float) -> tuple[float, float]:
    lat, lon = point
    return (math.radians(lon) * _EARTH_M * math.cos(math.radians(origin_lat)), math.radians(lat) * _EARTH_M)


def _distance(a: Point, b: Point) -> float:
    ax, ay = _xy(a, a[0])
    bx, by = _xy(b, a[0])
    return math.hypot(ax - bx, ay - by)


def split_at_gaps(points: Sequence[Point], gap_m: float = GAP_M) -> list[list[Point]]:
    """Tracés continus, sans les positions nulles ni les trous."""

    pieces: list[list[Point]] = []
    current: list[Point] = []
    for lat, lon in points:
        if lat is None or lon is None or (lat == 0 and lon == 0):
            continue
        point = (float(lat), float(lon))
        if current and _distance(current[-1], point) > gap_m:
            pieces.append(current)
            current = []
        current.append(point)
    pieces.append(current)
    return [piece for piece in pieces if len(piece) >= 2]


def simplify(points: Sequence[Point], tolerance_m: float = SIMPLIFY_M) -> list[Point]:
    """Douglas-Peucker itératif (pas de récursion sur une longue sortie)."""

    if len(points) < 3:
        return list(points)
    origin = points[0][0]
    xy = [_xy(point, origin) for point in points]
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start, end = stack.pop()
        (x1, y1), (x2, y2) = xy[start], xy[end]
        dx, dy = x2 - x1, y2 - y1
        length = math.hypot(dx, dy)
        worst, index = 0.0, -1
        for i in range(start + 1, end):
            px, py = xy[i]
            if length == 0:
                gap = math.hypot(px - x1, py - y1)
            else:
                gap = abs(dy * px - dx * py + x2 * y1 - y2 * x1) / length
            if gap > worst:
                worst, index = gap, i
        if index >= 0 and worst > tolerance_m:
            keep[index] = True
            stack.append((start, index))
            stack.append((index, end))
    return [point for point, kept in zip(points, keep) if kept]


def _encode_value(value: int) -> str:
    value = ~(value << 1) if value < 0 else value << 1
    chunks = []
    while value >= 0x20:
        chunks.append(chr((0x20 | (value & 0x1F)) + 63))
        value >>= 5
    chunks.append(chr(value + 63))
    return "".join(chunks)


def encode_polyline(points: Sequence[Point]) -> str:
    """Format « polyline » (précision 1e-5, environ 1 m)."""

    out: list[str] = []
    last_lat = last_lon = 0
    for lat, lon in points:
        ilat, ilon = round(lat * 1e5), round(lon * 1e5)
        out.append(_encode_value(ilat - last_lat))
        out.append(_encode_value(ilon - last_lon))
        last_lat, last_lon = ilat, ilon
    return "".join(out)


def decode_polyline(text: str) -> list[Point]:
    points: list[Point] = []
    index = lat = lon = 0
    while index < len(text):
        values = []
        for _ in range(2):
            shift = result = 0
            while True:
                byte = ord(text[index]) - 63
                index += 1
                result |= (byte & 0x1F) << shift
                shift += 5
                if byte < 0x20:
                    break
            values.append(~(result >> 1) if result & 1 else result >> 1)
        lat += values[0]
        lon += values[1]
        points.append((lat / 1e5, lon / 1e5))
    return points


def heatmap_lines(latitudes: Sequence[float | None], longitudes: Sequence[float | None]) -> list[str]:
    """Tracés encodés d'une sortie."""

    pieces = split_at_gaps(list(zip(latitudes, longitudes)))
    return [encode_polyline(simplify(piece)) for piece in pieces]
