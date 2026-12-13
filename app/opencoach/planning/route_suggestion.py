"""Boucles proposées depuis un départ, pour une distance et un D+ visés.

Recherche déterministe, en deux temps :

1. des centaines de boucles sont dessinées à vol d'oiseau autour du
   départ et leur dénivelé estimé sur une grille d'altitudes ;
2. les plus prometteuses sont calculées par les vrais chemins, une à la
   fois. L'écart constaté (détours, dénivelé réel) corrige aussitôt les
   estimations, et les meilleures boucles sont agrandies ou réduites.

Aucun appel à un modèle de langage.
"""

from __future__ import annotations

import math
import time
from collections.abc import Callable
from dataclasses import dataclass
from statistics import median
from typing import Literal

from opencoach.planning.planned_route import TrackPoint
from opencoach.planning.race_course import haversine_m, measure_track

Position = tuple[float, float]
# Chemins et routes mêlés, ou route seulement.
Surface = Literal["trail", "road"]

MAX_SUGGESTIONS = 3
# Grille d'altitudes : fine si le service suit, grossière sinon.
_GRID_SIDES = (41, 17)
_HEADINGS = 24
# Boucles différentes essayées avant d'ajuster les meilleures.
_EXPLORATION = 4
# Avec beaucoup de calculs, une part plus large d'essais différents.
_EXPLORATION_SHARE = 0.3
# Malus d'une direction déjà essayée, en écart de D+ : 15 % par essai.
_VISIT_PENALTY = 0.15
# Remises à la bonne taille d'une même boucle.
_MAX_RESIZES = 2
_MAX_CLIMB_GAP = 0.45
DEFAULT_TOLERANCE = 0.15
# En terrain plat, la tolérance sur le D+ ne descend pas sous 50 m.
_MIN_GAIN_TOLERANCE_M = 50.0
_TIME_LIMIT_S = 120.0
# Les chemins font des détours : longueur réelle / vol d'oiseau, au départ.
_DEFAULT_WINDING = 1.4
# Part de trace parcourue deux fois au-delà de laquelle ce n'est plus une boucle.
_MAX_REPEATED = 0.45
# Deux propositions doivent différer sur au moins la moitié du tracé.
_MAX_SHARED = 0.5
# Au-delà, une proposition de rechange n'a plus d'intérêt.
MAX_DISTANCE_GAP = 0.2
# « Route uniquement » : part non revêtue tolérée (accès au départ…).
_MAX_UNPAVED = 0.15
# « Route et chemins » : à écart égal, les vrais chemins passent devant.
_PAVED_PENALTY = 0.3
_BIG_ROADS = {"motorway", "trunk", "primary", "secondary", "tertiary"}


class RoutingUnavailable(RuntimeError):
    """Le service d'itinéraires ne répond plus : inutile d'insister."""


@dataclass(frozen=True, slots=True)
class RoutedTrack:
    """Trace calculée, et mètres parcourus par type de voie."""

    points: list[TrackPoint]
    ways: dict[str, float]
    unpaved_m: float = 0.0


@dataclass(frozen=True, slots=True)
class Loop:
    """Boucle à vol d'oiseau : points de passage en mètres autour du départ."""

    heading: int
    vias: tuple[tuple[float, float], ...]  # (est, nord)

    @property
    def length_m(self) -> float:
        corners = [(0.0, 0.0), *self.vias, (0.0, 0.0)]
        return sum(math.dist(a, b) for a, b in zip(corners, corners[1:]))

    def scaled(self, factor: float) -> Loop:
        return Loop(self.heading, tuple((x * factor, y * factor) for x, y in self.vias))


@dataclass(frozen=True, slots=True)
class Suggestion:
    track: list[TrackPoint]
    distance_km: float
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    # Part de voies revêtues (0 à 1), None si inconnue.
    paved_share: float | None
    heading: int
    score: float
    # Distance et D+ tous deux dans la tolérance demandée.
    within: bool


class ElevationGrid:
    """Altitudes d'un carré centré sur le départ."""

    def __init__(self, half_m: float, values: list[float | None]) -> None:
        self._half = half_m
        self._values = values
        self._side = math.isqrt(len(values))
        self.usable = all(value is not None for value in values)

    @staticmethod
    def positions(start: Position, half_m: float, side: int) -> list[Position]:
        step = 2 * half_m / (side - 1)
        return [
            _offset(start, -half_m + column * step, -half_m + row * step)
            for row in range(side)
            for column in range(side)
        ]

    def _at(self, x: float, y: float) -> float:
        step = 2 * self._half / (self._side - 1)
        column = min(max((x + self._half) / step, 0), self._side - 1.001)
        row = min(max((y + self._half) / step, 0), self._side - 1.001)
        c, r = int(column), int(row)
        dx, dy = column - c, row - r
        value = lambda at_row, at_column: self._values[at_row * self._side + at_column]  # noqa: E731
        return (
            value(r, c) * (1 - dx) * (1 - dy)
            + value(r, c + 1) * dx * (1 - dy)
            + value(r + 1, c) * (1 - dx) * dy
            + value(r + 1, c + 1) * dx * dy
        )

    def gain(self, loop: Loop) -> float:
        corners = [(0.0, 0.0), *loop.vias, (0.0, 0.0)]
        total = 0.0
        previous = self._at(0, 0)
        for a, b in zip(corners, corners[1:]):
            count = max(2, round(math.dist(a, b) / 120))
            for index in range(1, count + 1):
                height = self._at(a[0] + (b[0] - a[0]) * index / count, a[1] + (b[1] - a[1]) * index / count)
                total += max(0.0, height - previous)
                previous = height
        return total


def _sector(loop: Loop) -> int:
    """Direction de la boucle, par huitième de tour."""

    return loop.heading * 8 // _HEADINGS


def _offset(start: Position, east_m: float, north_m: float) -> Position:
    latitude = start[0] + math.degrees(north_m / 6_371_000)
    longitude = start[1] + math.degrees(east_m / (6_371_000 * math.cos(math.radians(start[0]))))
    return round(latitude, 6), round(longitude, 6)


def grid_half_m(distance_km: float) -> float:
    """Demi-côté de la grille : le point le plus loin d'une boucle."""

    return distance_km * 1000 * 0.4


def _base_loops() -> list[Loop]:
    """Triangles et losanges de plusieurs largeurs, dans toutes les directions."""

    loops = []
    for heading in range(_HEADINGS):
        angle = 2 * math.pi * heading / _HEADINGS
        for opening in (12, 20, 35, 50, 65):
            half = math.radians(opening)
            for middle in (None, 1.35):
                polar = [(angle - half, 1.0)]
                if middle:
                    polar.append((angle, middle))
                polar.append((angle + half, 1.0))
                loop = Loop(heading, tuple((math.sin(a) * r, math.cos(a) * r) for a, r in polar))
                loops.append(loop.scaled(1 / loop.length_m))
    return loops


def remove_dead_ends(points: list[TrackPoint]) -> list[TrackPoint]:
    """Retire les allers-retours vers un point de passage hors du chemin."""

    kept: list[TrackPoint] = []
    for point in points:
        if kept and kept[-1][:2] == point[:2]:
            continue
        if len(kept) > 1 and kept[-2][:2] == point[:2]:
            kept.pop()
            continue
        kept.append(point)
    return kept


def _edges(points: list[TrackPoint]) -> tuple[dict[frozenset[Position], float], float]:
    """Longueur de chaque segment, et mètres parcourus plus d'une fois."""

    lengths: dict[frozenset[Position], float] = {}
    repeated = 0.0
    for a, b in zip(points, points[1:]):
        key = frozenset((a[:2], b[:2]))
        length = haversine_m(a[0], a[1], b[0], b[1])
        if key in lengths:
            repeated += length
        lengths[key] = length
    return lengths, repeated


def _climb_gap(gain_m: float, target_gain_m: float) -> float:
    return abs(gain_m - target_gain_m) / max(target_gain_m, 200.0)


def within_tolerance(
    distance_km: float,
    gain_m: float | None,
    target_km: float,
    target_gain_m: float,
    tolerance: float,
) -> bool:
    margin = max(_MIN_GAIN_TOLERANCE_M, tolerance * target_gain_m)
    return (
        abs(distance_km - target_km) <= tolerance * target_km
        and gain_m is not None
        and abs(gain_m - target_gain_m) <= margin
    )


def _gap(distance_km: float, gain_m: float | None, target_km: float, target_gain_m: float) -> float:
    """Écart à la demande ; un petit D+ visé est jugé moins sévèrement."""

    return 3.0 * abs(distance_km - target_km) / target_km + _climb_gap(gain_m or 0.0, target_gain_m)


@dataclass(frozen=True, slots=True)
class _Result:
    suggestion: Suggestion
    loop: Loop
    # Boucle d'origine : ses versions agrandies ou réduites la partagent.
    origin: int
    edges: set[frozenset[Position]]


class _Search:
    """État de la recherche : essais faits et corrections apprises."""

    def __init__(self, start: Position, distance_km: float, gain_m: float, grid: ElevationGrid, tolerance: float, exploration: int, surface: Surface) -> None:
        self.start = start
        self.distance_km = distance_km
        self.gain_m = gain_m
        self.grid = grid
        self.tolerance = tolerance
        self.exploration = exploration
        self.surface = surface
        self.base = _base_loops()
        self.results: list[_Result] = []
        self.sectors: list[int] = []
        self.used: set[int] = set()
        self.resizes: dict[int, int] = {}
        self.windings: list[float] = []
        self.climbings: list[float] = []

    def next_loop(self, attempt: int) -> tuple[int, Loop]:
        if attempt >= self.exploration:
            resized = self._resized()
            if resized is not None:
                return resized
        return self._unexplored()

    def _resized(self) -> tuple[int, Loop] | None:
        """La meilleure boucle encore trop longue ou trop courte, ajustée."""

        seen: set[int] = set()
        for result in sorted(self.results, key=lambda item: item.suggestion.score):
            if result.origin in seen:
                continue
            seen.add(result.origin)
            if len(seen) > MAX_SUGGESTIONS:
                break
            ratio = self.distance_km / result.suggestion.distance_km
            # Relief hors sujet même à la bonne taille : autant chercher ailleurs.
            climb = (result.suggestion.elevation_gain_m or 0.0) * ratio
            if self.grid.usable and _climb_gap(climb, self.gain_m) > _MAX_CLIMB_GAP:
                continue
            if abs(result.suggestion.distance_km / self.distance_km - 1) > self.tolerance and self.resizes.get(result.origin, 0) < _MAX_RESIZES:
                self.resizes[result.origin] = self.resizes.get(result.origin, 0) + 1
                return result.origin, result.loop.scaled(self._resize_factor(result))
        return None

    def _resize_factor(self, result: _Result) -> float:
        """Proportionnel, ou à mi-chemin d'un essai tombé de l'autre côté."""

        wanted = self.distance_km
        distance = result.suggestion.distance_km
        for other in self.results:
            reached = other.suggestion.distance_km
            if other.origin == result.origin and (reached - wanted) * (distance - wanted) < 0:
                share = (wanted - distance) / (reached - distance)
                return 1 + share * (other.loop.length_m / result.loop.length_m - 1)
        return min(1.5, max(0.6, wanted / distance))

    def _unexplored(self) -> tuple[int, Loop]:
        """La boucle la plus prometteuse, dans une direction peu essayée."""

        winding = min(2.5, max(1.1, median(self.windings))) if self.windings else _DEFAULT_WINDING
        climbing = min(6.0, max(0.5, median(self.climbings))) if self.climbings else 1.0
        length = self.distance_km * 1000 / winding

        def rank(index: int) -> float:
            loop = self.base[index]
            visits = self.sectors.count(_sector(loop))
            if not self.grid.usable:
                return visits
            gain = self.grid.gain(loop.scaled(length)) * climbing
            return _climb_gap(gain, self.gain_m) + _VISIT_PENALTY * visits

        index = min((index for index in range(len(self.base)) if index not in self.used), key=rank)
        self.used.add(index)
        self.sectors.append(_sector(self.base[index]))
        return index, self.base[index].scaled(length)

    def record(self, origin: int, loop: Loop, routed: RoutedTrack) -> None:
        track = remove_dead_ends(routed.points)
        if len(track) < 10:
            return
        distance, gain, loss = measure_track(track)
        if distance <= 0.5:
            return
        self.windings.append(distance * 1000 / loop.length_m)
        estimated = self.grid.gain(loop) if self.grid.usable else 0.0
        if gain and estimated > 20:
            self.climbings.append(gain / estimated)
        lengths, repeated = _edges(track)
        repeated_share = repeated / (distance * 1000)
        if repeated_share > _MAX_REPEATED:
            return
        total = sum(routed.ways.values())
        roads = sum(length for kind, length in routed.ways.items() if kind in _BIG_ROADS)
        unpaved = min(1.0, routed.unpaved_m / total) if total else 0.0
        if self.surface == "road" and unpaved > _MAX_UNPAVED:
            return
        within = within_tolerance(distance, gain, self.distance_km, self.gain_m, self.tolerance)
        # Dans la tolérance, l'agrément du tracé compte plus que l'écart restant.
        score = (
            _gap(distance, gain, self.distance_km, self.gain_m) * (0.4 if within else 1.0)
            + max(0.0, repeated_share - 0.08)
            + (roads / total if total else 0.0)
            + (3.0 * unpaved if self.surface == "road" else _PAVED_PENALTY * (1 - unpaved))
        )
        self.results.append(
            _Result(
                Suggestion(
                    track=track,
                    distance_km=distance,
                    elevation_gain_m=gain,
                    elevation_loss_m=loss,
                    paved_share=round(1 - unpaved, 2) if total else None,
                    heading=loop.heading,
                    score=round(score, 3),
                    within=within,
                ),
                loop,
                origin,
                set(lengths),
            )
        )


def suggest_loops(
    start: Position,
    *,
    distance_km: float,
    elevation_gain_m: float,
    elevations: Callable[[list[Position]], list[float | None]],
    route: Callable[[list[Position]], RoutedTrack | None],
    tolerance: float = DEFAULT_TOLERANCE,
    surface: Surface = "trail",
    min_routes: int = 0,
    max_routes: int = 11,
    progress: Callable[[int, int, list[Suggestion]], None] = lambda done, total, best: None,
) -> list[Suggestion]:
    """Jusqu'à trois boucles différentes, la plus proche de la demande d'abord.

    ``route`` rend None sans chemin possible et lève ``RoutingUnavailable``
    si le service s'arrête : les boucles déjà trouvées sont alors rendues.
    ``min_routes`` : essais faits même si trois boucles conviennent déjà,
    pour garder les plus agréables.
    ``progress`` reçoit, avant chaque calcul, les meilleures boucles du moment.
    """

    half = grid_half_m(distance_km)
    for side in _GRID_SIDES:
        grid = ElevationGrid(half, elevations(ElevationGrid.positions(start, half, side)))
        if grid.usable:
            break
    exploration = max(_EXPLORATION, round(max_routes * _EXPLORATION_SHARE))
    search = _Search(start, distance_km, elevation_gain_m, grid, tolerance, exploration, surface)
    deadline = time.monotonic() + _TIME_LIMIT_S

    for attempt in range(max_routes):
        best = _distinct(search.results, distance_km)
        progress(attempt, max_routes, best)
        if attempt >= min_routes and len(best) == MAX_SUGGESTIONS and all(item.within for item in best):
            break
        if time.monotonic() > deadline:
            break
        origin, loop = search.next_loop(attempt)
        try:
            routed = route([start, *(_offset(start, *via) for via in loop.vias), start])
        except RoutingUnavailable:
            if search.results:
                break
            raise
        if routed is not None:
            search.record(origin, loop, routed)

    return _distinct(search.results, distance_km)


def _distinct(results: list[_Result], distance_km: float) -> list[Suggestion]:
    kept: list[_Result] = []
    for result in sorted(results, key=lambda item: (not item.suggestion.within, item.suggestion.score)):
        gap = abs(result.suggestion.distance_km - distance_km) / distance_km
        if kept and gap > MAX_DISTANCE_GAP:
            continue
        if any(
            result.origin == other.origin
            or len(result.edges & other.edges) > _MAX_SHARED * min(len(result.edges), len(other.edges))
            for other in kept
        ):
            continue
        kept.append(result)
        if len(kept) == MAX_SUGGESTIONS:
            break
    return [result.suggestion for result in kept]
