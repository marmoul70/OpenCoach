"""Aperçu léger d'une sortie pour la liste des activités.

La liste affiche, pour chaque sortie dont le détail a été importé, une
petite vignette : le tracé GPS quand il existe, sinon le profil de
fréquence cardiaque. Les flux complets (plusieurs milliers de points)
sont réduits à quelques dizaines de points, déjà ramenés dans un carré
de 0 à 100 pour le tracé.
"""

from __future__ import annotations

from math import cos, radians
from typing import Any, Sequence

PREVIEW_POINTS = 48


def _number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _sample(items: Sequence[Any], count: int) -> list[Any]:
    """Garde `count` éléments régulièrement espacés (premier et dernier inclus)."""
    if len(items) <= count:
        return list(items)
    step = (len(items) - 1) / (count - 1)
    return [items[round(index * step)] for index in range(count)]


def build_track_preview(
    latitudes: Sequence[Any],
    longitudes: Sequence[Any],
    points: int = PREVIEW_POINTS,
) -> list[list[float]] | None:
    """Tracé simplifié, en coordonnées 0–100 (x vers l'est, y vers le sud).

    Les proportions sont conservées (la longitude est corrigée par la
    latitude moyenne) et le tracé est centré dans le carré.
    """
    pairs = [
        (latitude, longitude)
        for latitude, longitude in (
            (_number(lat), _number(lng)) for lat, lng in zip(latitudes, longitudes)
        )
        if latitude is not None
        and longitude is not None
        and not (latitude == 0 and longitude == 0)
    ]
    if len(pairs) < 2:
        return None

    mean_latitude = sum(latitude for latitude, _ in pairs) / len(pairs)
    scale_x = cos(radians(mean_latitude))
    projected = [(longitude * scale_x, -latitude) for latitude, longitude in pairs]

    xs = [x for x, _ in projected]
    ys = [y for _, y in projected]
    width = max(xs) - min(xs)
    height = max(ys) - min(ys)
    span = max(width, height)
    if span <= 0:
        return None

    offset_x = (span - width) / 2
    offset_y = (span - height) / 2
    return [
        [
            round((x - min(xs) + offset_x) / span * 100, 1),
            round((y - min(ys) + offset_y) / span * 100, 1),
        ]
        for x, y in _sample(projected, points)
    ]


def build_heart_rate_preview(
    heart_rates: Sequence[Any],
    points: int = PREVIEW_POINTS,
) -> list[int] | None:
    """Profil de fréquence cardiaque : moyenne de chaque tranche de la sortie."""
    values = [
        value
        for value in (_number(item) for item in heart_rates)
        if value is not None and 30 <= value <= 240
    ]
    if len(values) < points:
        return [round(value) for value in values] if len(values) >= 2 else None

    size = len(values) / points
    result = []
    for index in range(points):
        chunk = values[round(index * size):round((index + 1) * size)]
        result.append(round(sum(chunk) / len(chunk)))
    return result


def build_activity_preview(streams: dict[str, Sequence[Any]]) -> dict[str, Any] | None:
    """Aperçu d'une sortie à partir de ses flux, ou None s'il n'y a rien à montrer."""
    track = build_track_preview(
        streams.get("latitude") or [],
        streams.get("longitude") or [],
    )
    heart_rate = build_heart_rate_preview(streams.get("heartrate") or [])
    if track is None and heart_rate is None:
        return None
    return {
        "track": track,
        "heart_rate": heart_rate,
    }
