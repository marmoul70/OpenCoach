"""Tronçons d'un parcours : itinéraire BRouter, altitude Open-Meteo.

Services libres et sans clé. Seules les coordonnées des deux points du
tronçon leur sont envoyées, rien sur l'athlète. ``OPENCOACH_BROUTER_URL``
permet de passer à une instance BRouter personnelle.
"""

from __future__ import annotations

import os
from collections.abc import Callable
from typing import Any

import httpx

from opencoach.planning.planned_route import TrackPoint, straight_points
from opencoach.planning.race_course import haversine_m

BROUTER_URL = "https://brouter.de/brouter"
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
# Sentiers et chemins à pied.
_PROFILE = "hiking-mountain"
MAX_LEG_M = 50_000.0

Fetcher = Callable[[str, dict[str, Any]], httpx.Response]


class RouteLegError(RuntimeError):
    """Tronçon impossible à calculer ; le message est pour l'athlète."""


def _get(url: str, params: dict[str, Any]) -> httpx.Response:
    return httpx.get(url, params=params, timeout=20.0)


def trail_leg(
    start: tuple[float, float],
    end: tuple[float, float],
    *,
    fetch: Fetcher = _get,
) -> list[TrackPoint]:
    """Itinéraire à pied entre deux points, par les sentiers et chemins."""

    if haversine_m(*start, *end) > MAX_LEG_M:
        raise RouteLegError("Ces deux points sont trop éloignés (50 km au plus) : ajoute un point entre les deux.")
    try:
        response = fetch(
            os.getenv("OPENCOACH_BROUTER_URL") or BROUTER_URL,
            {
                "lonlats": f"{start[1]},{start[0]}|{end[1]},{end[0]}",
                "profile": _PROFILE,
                "alternativeidx": 0,
                "format": "geojson",
            },
        )
    except httpx.HTTPError as exc:
        raise RouteLegError("Le calcul d'itinéraire ne répond pas.") from exc
    if response.status_code == 400:
        raise RouteLegError("Aucun chemin trouvé entre ces deux points.")
    try:
        response.raise_for_status()
        coordinates = response.json()["features"][0]["geometry"]["coordinates"]
        points = [
            (
                round(float(item[1]), 6),
                round(float(item[0]), 6),
                round(float(item[2]), 1) if len(item) > 2 else None,
            )
            for item in coordinates
        ]
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as exc:
        raise RouteLegError("Le calcul d'itinéraire ne répond pas.") from exc
    if len(points) < 2:
        raise RouteLegError("Aucun chemin trouvé entre ces deux points.")
    return points


def straight_leg(
    start: tuple[float, float],
    end: tuple[float, float],
    *,
    fetch: Fetcher = _get,
) -> list[TrackPoint]:
    """Ligne droite ; sans altitude si le service est en panne."""

    if haversine_m(*start, *end) > MAX_LEG_M:
        raise RouteLegError("Ces deux points sont trop éloignés (50 km au plus) : ajoute un point entre les deux.")
    positions = straight_points(start, end)
    elevations: list[float | None] = [None] * len(positions)
    try:
        response = fetch(
            ELEVATION_URL,
            {
                "latitude": ",".join(str(latitude) for latitude, _ in positions),
                "longitude": ",".join(str(longitude) for _, longitude in positions),
            },
        )
        response.raise_for_status()
        values = response.json().get("elevation")
        if isinstance(values, list) and len(values) == len(positions):
            elevations = [float(value) if isinstance(value, (int, float)) else None for value in values]
    except (httpx.HTTPError, ValueError, AttributeError):
        pass
    return [(*position, elevation) for position, elevation in zip(positions, elevations)]
