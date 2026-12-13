"""Parcours : itinéraire BRouter, altitude et adresses IGN (secours Open-Meteo).

Services libres et sans clé. Seules les coordonnées des points (ou le
texte de l'adresse cherchée) leur sont envoyées, rien sur l'athlète.

Les itinéraires sont calculés sur la VM si BRouter y est installé
(``scripts/maintenance/install-brouter.sh``, cartes de France) ; sinon, ou
hors de ses cartes, par le service public, au débit limité.
"""

from __future__ import annotations

import os
import time
from collections.abc import Callable
from typing import Any

import httpx

from opencoach.planning.planned_route import TrackPoint, straight_points
from opencoach.planning.race_course import haversine_m
from opencoach.planning.route_suggestion import RoutedTrack, RoutingUnavailable, Surface

LOCAL_BROUTER_URL = "http://127.0.0.1:17777/brouter"
PUBLIC_BROUTER_URL = "https://brouter.de/brouter"
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
IGN_ELEVATION_URL = "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json"
_IGN_BATCH = 2000
_MAX_FALLBACK_POINTS = 300
GEOCODING_URL = "https://data.geopf.fr/geocodage/search"
# Réglages de calcul : (sur la VM, sur le service public). Le réglage route
# d'OpenCoach n'existe que sur la VM ; le plus proche ailleurs est cycliste.
_PROFILES: dict[str, tuple[str, str]] = {
    "trail": ("hiking-mountain", "hiking-mountain"),
    "road": ("opencoach-route", "fastbike"),
}
_PAVED = {"asphalt", "paved", "concrete", "paving_stones", "sett", "cobblestone", "wood", "metal"}
MAX_LEG_M = 50_000.0
# Attente entre deux calculs d'une recherche, sur le service public.
_PAUSE_S = 1.0
# Calculs d'une recherche de boucles : (minimum, maximum).
_PUBLIC_ROUTES = (0, 11)
_LOCAL_ROUTES = (20, 150)

Fetcher = Callable[[str, dict[str, Any]], httpx.Response]


class RouteLegError(RuntimeError):
    """Tronçon impossible à calculer ; le message est pour l'athlète."""


class RouteServiceError(RouteLegError, RoutingUnavailable):
    """Le service d'itinéraires est en panne ou injoignable."""


class _UnknownArea(RouteServiceError):
    """Zone absente des cartes installées."""


def _local_url() -> str:
    return os.getenv("OPENCOACH_BROUTER_URL") or LOCAL_BROUTER_URL


def _get(url: str, params: dict[str, Any]) -> httpx.Response:
    return httpx.get(url, params=params, timeout=20.0)


def _post(url: str, body: dict[str, Any]) -> httpx.Response:
    return httpx.post(url, json=body, timeout=20.0)


def foot_route(
    positions: list[tuple[float, float]],
    *,
    surface: Surface = "trail",
    fetch: Fetcher = _get,
) -> RoutedTrack:
    """Itinéraire à pied passant par ces points, par les chemins ou par la route."""

    try:
        return _route_on(_local_url(), positions, surface, fetch)
    except RouteServiceError:
        return _route_on(PUBLIC_BROUTER_URL, positions, surface, fetch)


def _route_on(
    url: str,
    positions: list[tuple[float, float]],
    surface: Surface,
    fetch: Fetcher,
) -> RoutedTrack:
    if any(haversine_m(*start, *end) > MAX_LEG_M for start, end in zip(positions, positions[1:])):
        raise RouteLegError("Ces deux points sont trop éloignés (50 km au plus) : ajoute un point entre les deux.")
    try:
        response = fetch(
            url,
            {
                "lonlats": "|".join(f"{longitude},{latitude}" for latitude, longitude in positions),
                "profile": _PROFILES[surface][1 if url == PUBLIC_BROUTER_URL else 0],
                "alternativeidx": 0,
                "format": "geojson",
            },
        )
    except httpx.HTTPError as exc:
        raise RouteServiceError("Le calcul d'itinéraire ne répond pas.") from exc
    if response.status_code in (403, 429):
        raise RouteServiceError("Trop de calculs d'itinéraire à la suite : réessaie dans quelques minutes.")
    if response.status_code == 400 and "datafile" in response.text:
        raise _UnknownArea("Cette zone n'est pas sur la carte.")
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
    ways, unpaved = _way_lengths(feature)
    return RoutedTrack(points=points, ways=ways, unpaved_m=unpaved)


def _way_lengths(feature: dict[str, Any]) -> tuple[dict[str, float], float]:
    """Mètres par type de voie OpenStreetMap, et mètres non revêtus.

    Vide si BRouter ne donne pas le détail des voies.
    """

    lengths: dict[str, float] = {}
    unpaved = 0.0
    try:
        header, *rows = feature["properties"]["messages"]
        distance, tags = header.index("Distance"), header.index("WayTags")
        for row in rows:
            way = dict(tag.split("=", 1) for tag in row[tags].split() if "=" in tag)
            if "highway" not in way:
                continue
            kind = way["highway"].removesuffix("_link")
            lengths[kind] = lengths.get(kind, 0.0) + float(row[distance])
            if not _is_paved(kind, way):
                unpaved += float(row[distance])
    except (KeyError, IndexError, TypeError, ValueError, AttributeError):
        return {}, 0.0
    return lengths, unpaved


def _is_paved(kind: str, way: dict[str, str]) -> bool:
    """Revêtement connu, sinon déduit du type de voie."""

    if "surface" in way:
        return way["surface"] in _PAVED
    return kind not in {"track", "path", "bridleway"} or way.get("tracktype") == "grade1"


def routed_leg(
    start: tuple[float, float],
    end: tuple[float, float],
    *,
    surface: Surface = "trail",
    fetch: Fetcher = _get,
) -> list[TrackPoint]:
    """Itinéraire à pied entre deux points, par les chemins ou par la route."""

    return foot_route([start, end], surface=surface, fetch=fetch).points


class LoopRouter:
    """Calculs d'une recherche de boucles, tous sur le même service.

    Sur la VM, des dizaines d'essais sans attente ; sur le service public,
    peu de calculs, en série et espacés, pour rester dans ses limites.
    """

    def __init__(
        self,
        start: tuple[float, float],
        *,
        surface: Surface = "trail",
        fetch: Fetcher = _get,
        pause: Callable[[float], None] = time.sleep,
    ) -> None:
        self._fetch = fetch
        self._surface = surface
        self._pause = pause
        self._calls = 0
        self.local = self._local_answers(start)
        self._url = _local_url() if self.local else PUBLIC_BROUTER_URL
        self.min_routes, self.max_routes = _LOCAL_ROUTES if self.local else _PUBLIC_ROUTES

    def _local_answers(self, start: tuple[float, float]) -> bool:
        try:
            _route_on(_local_url(), [start, (start[0] + 0.003, start[1])], self._surface, self._fetch)
        except RouteServiceError:
            return False
        except RouteLegError:
            pass
        return True

    def __call__(self, positions: list[tuple[float, float]]) -> RoutedTrack | None:
        if self._calls and not self.local:
            self._pause(_PAUSE_S)
        self._calls += 1
        try:
            return _route_on(self._url, positions, self._surface, self._fetch)
        except _UnknownArea:
            # Un point de la boucle sort des cartes : essayer une autre boucle.
            return None
        except RouteServiceError:
            raise
        except RouteLegError:
            return None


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
    post: Fetcher = _post,
) -> list[float | None]:
    """Altitudes IGN, complétées par Open-Meteo hors de France.

    Open-Meteo compte chaque point dans un quota horaire partagé avec la
    météo : il ne reçoit que les points manquants, et jamais en masse.
    """

    values = _ign_elevations(positions, post)
    missing = [index for index, value in enumerate(values) if value is None]
    if 0 < len(missing) <= _MAX_FALLBACK_POINTS:
        for index, value in zip(missing, _open_meteo_elevations([positions[index] for index in missing], fetch)):
            values[index] = value
    return values


def _ign_elevations(positions: list[tuple[float, float]], post: Fetcher) -> list[float | None]:
    values: list[float | None] = []
    for index in range(0, len(positions), _IGN_BATCH):
        part = positions[index : index + _IGN_BATCH]
        found: list[float | None] = [None] * len(part)
        try:
            response = post(
                IGN_ELEVATION_URL,
                {
                    "lon": "|".join(str(longitude) for _, longitude in part),
                    "lat": "|".join(str(latitude) for latitude, _ in part),
                    "resource": "ign_rge_alti_wld",
                    "delimiter": "|",
                    "indent": "false",
                    "measures": "false",
                    "zonly": "true",
                },
            )
            response.raise_for_status()
            answer = response.json()["elevations"]
            if len(answer) == len(part):
                # -99999 : hors de la couverture.
                found = [float(value) if value > -1000 else None for value in answer]
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            pass
        values.extend(found)
    return values


def _open_meteo_elevations(positions: list[tuple[float, float]], fetch: Fetcher) -> list[float | None]:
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
    post: Fetcher = _post,
) -> list[TrackPoint]:
    """Ligne droite ; sans altitude si le service est en panne."""

    if haversine_m(*start, *end) > MAX_LEG_M:
        raise RouteLegError("Ces deux points sont trop éloignés (50 km au plus) : ajoute un point entre les deux.")
    positions = straight_points(start, end)
    return [(*position, height) for position, height in zip(positions, elevations(positions, fetch=fetch, post=post))]
