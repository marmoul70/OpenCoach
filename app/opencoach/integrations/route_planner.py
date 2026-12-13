"""Parcours : itinéraire BRouter, altitude Open-Meteo, adresses IGN.

Services libres et sans clé. Seules les coordonnées des points (ou le
texte de l'adresse cherchée) leur sont envoyées, rien sur l'athlète. ``OPENCOACH_BROUTER_URL``
permet de passer à une instance BRouter personnelle.
"""

from __future__ import annotations

import os
import time
from collections.abc import Callable
from typing import Any

import httpx

from opencoach.planning.planned_route import TrackPoint, straight_points
from opencoach.planning.race_course import haversine_m
from opencoach.planning.route_suggestion import RoutedTrack, RoutingUnavailable

BROUTER_URL = "https://brouter.de/brouter"
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
GEOCODING_URL = "https://data.geopf.fr/geocodage/search"
# Sentiers et chemins à pied.
_PROFILE = "hiking-mountain"
MAX_LEG_M = 50_000.0
# Attente entre deux calculs d'une recherche de boucle.
_PAUSE_S = 1.0

Fetcher = Callable[[str, dict[str, Any]], httpx.Response]


class RouteLegError(RuntimeError):
    """Tronçon impossible à calculer ; le message est pour l'athlète."""


class RouteServiceError(RouteLegError, RoutingUnavailable):
    """Le service d'itinéraires est en panne ou injoignable."""


def _get(url: str, params: dict[str, Any]) -> httpx.Response:
    return httpx.get(url, params=params, timeout=20.0)


def trail_route(
    positions: list[tuple[float, float]],
    *,
    fetch: Fetcher = _get,
) -> RoutedTrack:
    """Itinéraire à pied passant par ces points, par les sentiers et chemins."""

    if any(haversine_m(*start, *end) > MAX_LEG_M for start, end in zip(positions, positions[1:])):
        raise RouteLegError("Ces deux points sont trop éloignés (50 km au plus) : ajoute un point entre les deux.")
    try:
        response = fetch(
            os.getenv("OPENCOACH_BROUTER_URL") or BROUTER_URL,
            {
                "lonlats": "|".join(f"{longitude},{latitude}" for latitude, longitude in positions),
                "profile": _PROFILE,
                "alternativeidx": 0,
                "format": "geojson",
            },
        )
    except httpx.HTTPError as exc:
        raise RouteServiceError("Le calcul d'itinéraire ne répond pas.") from exc
    if response.status_code in (403, 429):
        raise RouteServiceError("Trop de calculs d'itinéraire à la suite : réessaie dans quelques minutes.")
    if response.status_code == 400:
        raise RouteLegError("Aucun chemin trouvé entre ces deux points.")
    try:
        response.raise_for_status()
        feature = response.json()["features"][0]
        points = [
            (
                round(float(item[1]), 6),
                round(float(item[0]), 6),
                round(float(item[2]), 1) if len(item) > 2 else None,
            )
            for item in feature["geometry"]["coordinates"]
        ]
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as exc:
        raise RouteServiceError("Le calcul d'itinéraire ne répond pas.") from exc
    if len(points) < 2:
        raise RouteLegError("Aucun chemin trouvé entre ces deux points.")
    return RoutedTrack(points=points, ways=_way_lengths(feature))


def _way_lengths(feature: dict[str, Any]) -> dict[str, float]:
    """Mètres par type de voie OpenStreetMap ; vide si BRouter ne les donne pas."""

    lengths: dict[str, float] = {}
    try:
        header, *rows = feature["properties"]["messages"]
        distance, tags = header.index("Distance"), header.index("WayTags")
        for row in rows:
            for tag in row[tags].split():
                if tag.startswith("highway="):
                    kind = tag.removeprefix("highway=").removesuffix("_link")
                    lengths[kind] = lengths.get(kind, 0.0) + float(row[distance])
                    break
    except (KeyError, IndexError, TypeError, ValueError, AttributeError):
        return {}
    return lengths


def trail_leg(
    start: tuple[float, float],
    end: tuple[float, float],
    *,
    fetch: Fetcher = _get,
) -> list[TrackPoint]:
    """Itinéraire à pied entre deux points, par les sentiers et chemins."""

    return trail_route([start, end], fetch=fetch).points


def loop_router(
    *,
    fetch: Fetcher = _get,
    pause: Callable[[float], None] = time.sleep,
) -> Callable[[list[tuple[float, float]]], RoutedTrack | None]:
    """Calculs en série, espacés pour ménager le service public."""

    first = True

    def route(positions: list[tuple[float, float]]) -> RoutedTrack | None:
        nonlocal first
        if not first:
            pause(_PAUSE_S)
        first = False
        try:
            return trail_route(positions, fetch=fetch)
        except RouteServiceError:
            raise
        except RouteLegError:
            return None

    return route


def search_places(
    query: str,
    *,
    near: tuple[float, float] | None = None,
    fetch: Fetcher = _get,
) -> list[tuple[str, float, float]]:
    """Adresses, rues et communes de France (Géoplateforme IGN).

    ``near`` fait passer devant les lieux proches ; arrondi à 0,1 degré,
    pour ne pas transmettre la position exacte de l'athlète.
    """

    params: dict[str, Any] = {"q": query, "limit": 6, "index": "address"}
    if near is not None:
        params |= {"lat": round(near[0], 1), "lon": round(near[1], 1)}
    try:
        response = fetch(GEOCODING_URL, params)
        response.raise_for_status()
        places = []
        for feature in response.json()["features"]:
            longitude, latitude = feature["geometry"]["coordinates"][:2]
            places.append((str(feature["properties"]["label"]), round(float(latitude), 6), round(float(longitude), 6)))
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        raise RouteLegError("La recherche d'adresse ne répond pas.") from exc
    return places


def elevations(
    positions: list[tuple[float, float]],
    *,
    fetch: Fetcher = _get,
) -> list[float | None]:
    """Altitudes Open-Meteo (100 points par appel) ; None si indisponibles."""

    values: list[float | None] = []
    for index in range(0, len(positions), 100):
        part = positions[index : index + 100]
        found: list[float | None] = [None] * len(part)
        try:
            response = fetch(
                ELEVATION_URL,
                {
                    "latitude": ",".join(str(latitude) for latitude, _ in part),
                    "longitude": ",".join(str(longitude) for _, longitude in part),
                },
            )
            response.raise_for_status()
            answer = response.json().get("elevation")
            if isinstance(answer, list) and len(answer) == len(part):
                found = [float(value) if isinstance(value, (int, float)) else None for value in answer]
        except (httpx.HTTPError, ValueError, AttributeError):
            pass
        values.extend(found)
    return values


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
    return [(*position, height) for position, height in zip(positions, elevations(positions, fetch=fetch))]
