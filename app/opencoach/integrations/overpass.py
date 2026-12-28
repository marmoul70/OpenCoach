"""Routes et chemins autour d'un point, lus dans OpenStreetMap (service en ligne Overpass).

Secours de « Trouver une pente » : tes sorties, sur le serveur, passent
d'abord ; la carte en ligne quand elles donnent trop peu de montées, ou à la
demande. Seules les coordonnées du
centre et le rayon partent ; une requête par recherche, gardée en mémoire.
"""

from __future__ import annotations

from dataclasses import dataclass

import httpx

OVERPASS_URLS = (
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
)
_HEADERS = {"User-Agent": "OpenCoach (self-hosted personal server)"}
_KINDS = "residential|unclassified|tertiary|secondary|living_street|service|pedestrian|road|path|footway|track|bridleway|cycleway"
_NOT_FOR_RUNNERS = {"private", "no"}


class OverpassUnavailable(RuntimeError):
    """La carte n'a pas pu être lue ; le message est pour l'athlète."""


@dataclass(frozen=True, slots=True)
class OsmWay:
    nodes: tuple[int, ...]
    positions: tuple[tuple[float, float], ...]
    name: str | None


def fetch_ways(latitude: float, longitude: float, radius_m: int) -> list[OsmWay]:
    query = (
        "[out:json][timeout:40];"
        f'way(around:{radius_m},{latitude:.5f},{longitude:.5f})["highway"~"^({_KINDS})$"];'
        "out body geom;"
    )
    last: Exception | None = None
    for url in OVERPASS_URLS:
        try:
            response = httpx.post(url, data={"data": query}, headers=_HEADERS, timeout=60.0)
            response.raise_for_status()
            return parse_ways(response.json())
        except (httpx.HTTPError, ValueError) as error:
            last = error
    raise OverpassUnavailable(
        "La carte en ligne ne répond pas pour l'instant : réessaie dans quelques minutes."
    ) from last


def parse_ways(answer: dict) -> list[OsmWay]:
    ways = []
    for element in answer.get("elements") or []:
        if element.get("type") != "way":
            continue
        tags = element.get("tags") or {}
        # Ponts et tunnels : l'altitude du terrain n'est pas celle de la route.
        if tags.get("bridge", "no") != "no" or tags.get("tunnel", "no") != "no":
            continue
        if tags.get("access") in _NOT_FOR_RUNNERS or tags.get("foot") in _NOT_FOR_RUNNERS:
            continue
        geometry = element.get("geometry") or []
        nodes = element.get("nodes") or []
        if len(geometry) < 2 or len(geometry) != len(nodes):
            continue
        ways.append(OsmWay(
            nodes=tuple(int(node) for node in nodes),
            positions=tuple((float(point["lat"]), float(point["lon"])) for point in geometry),
            name=tags.get("name"),
        ))
    return ways
