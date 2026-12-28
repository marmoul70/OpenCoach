"""« Trouver une pente » : montées autour d'un point.

D'abord le serveur : traces GPS et altitude de la montre de tes sorties à
pied, avec le nombre de tes sorties passées par chaque montée. Ensuite, en
secours (moins de trois montées trouvées, ou à la demande), les routes et
chemins d'OpenStreetMap autour du point, avec l'altitude IGN : deux services
en ligne qui ne reçoivent que des coordonnées. Lecture seule ; traces, carte
et altitudes gardées en mémoire.
"""

from __future__ import annotations

import math
import time
from collections import OrderedDict
from dataclasses import dataclass, replace
from threading import Lock
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, ActivityStream, AthleteProfile, TrainingSession
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.integrations import overpass, route_planner
from opencoach.planning import slope_finder as rules
from opencoach.planning.race_course import haversine_m
from opencoach.services.climb_profile import load_climb_profile
from opencoach.services.route_passages import _boxes
from opencoach.services.training_trends import RUNNING_SPORT_TYPES
from opencoach.training.climb_profile import generic_factor

RADII_M = (1000, 3000, 5000)
LENGTHS_M = (200, 400, 800, 1500)
MAX_RESULTS = 40
# Sous ce nombre de montées dans tes sorties, la carte en ligne prend le relais.
ENOUGH_KNOWN = 3
_STREAMS = ("latitude", "longitude", "altitude")
_SPORTS = RUNNING_SPORT_TYPES | {"Hike", "Walk", "Randonnée", "Marche"}

# Au-delà, les routes de la carte sont échantillonnées plus largement.
_MAX_MAP_POINTS = 30_000
_MAP_TTL_S = 24 * 3600

_lock = Lock()
_TRACK_CACHE: OrderedDict[str, tuple[tuple, list[rules.Point]]] = OrderedDict()
_TRACK_CACHE_MAX = 800
_MAP_CACHE: OrderedDict[tuple, tuple[float, list[overpass.OsmWay]]] = OrderedDict()
_ELEVATION_CACHE: dict[tuple[float, float], float | None] = {}
_ELEVATION_CACHE_MAX = 400_000


def clear_slope_cache() -> None:
    with _lock:
        _TRACK_CACHE.clear()
        _MAP_CACHE.clear()
        _ELEVATION_CACHE.clear()


@dataclass(frozen=True, slots=True)
class Search:
    center: rules.Position
    radius_m: int
    low: float
    high: float
    min_length: float
    downhill: bool = False
    # Secours en ligne (carte OpenStreetMap + altitude IGN) : None = seulement
    # si tes sorties donnent trop peu de montées ; True = demandé.
    online: bool | None = None


def search_climbs(db: Session, athlete_profile_id: UUID, search: Search) -> dict[str, Any]:
    known = _history_climbs(db, athlete_profile_id, search)
    discovered: list[rules.Climb] = []
    problem = None
    online = search.online if search.online is not None else len(known) < ENOUGH_KNOWN
    if online:
        try:
            discovered = rules.remove_known(_map_climbs(search), known)
        except overpass.OverpassUnavailable as error:
            problem = str(error)
    found = sorted(
        known + discovered,
        key=lambda climb: rules.distance_from(search.center, climb),
    )[:MAX_RESULTS]
    return {"climbs": [_payload(search, climb) for climb in found], "online": online, "problem": problem}


def _payload(search: Search, climb: rules.Climb) -> dict[str, Any]:
    points = list(climb.points)
    if search.downhill:
        # Une descente se lit du haut vers le bas.
        points.reverse()
    return {
        "points": [list(point) for point in rules.simplify(points)],
        "length_m": climb.length_m,
        "gain_m": climb.gain_m,
        "avg_grade": climb.avg_grade,
        "max_grade": climb.max_grade,
        "runs": climb.runs,
        "name": climb.name,
        "distance_m": round(haversine_m(search.center[0], search.center[1], points[0][0], points[0][1])),
    }


# ---------------------------------------------------------------- sorties


def _history_climbs(db: Session, athlete_profile_id: UUID, search: Search) -> list[rules.Climb]:
    lat, lon = search.center
    margin_lat = search.radius_m / 111_000
    margin_lon = margin_lat / max(0.2, _cos(lat))
    near = [
        activity_id
        for activity_id, (lat_min, lat_max, lon_min, lon_max) in _boxes(db, athlete_profile_id).items()
        if lat_min <= lat + margin_lat and lat_max >= lat - margin_lat
        and lon_min <= lon + margin_lon and lon_max >= lon - margin_lon
    ]
    if not near:
        return []
    activities = deduplicate_activities(db.scalars(
        select(Activity).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.id.in_([UUID(item) for item in near]),
            Activity.sport_type.in_(_SPORTS),
        )
    ).all())
    tracks = []
    climbs: list[rules.Climb] = []
    for activity in activities:
        samples = _activity_samples(db, activity.id)
        if search.downhill:
            samples = list(reversed(samples))
        if samples:
            tracks.append(rules.TrackIndex(samples))
        for climb in rules.find_climbs(
            samples, low=search.low, high=search.high, min_length=search.min_length, smooth=2, both_ways=False,
        ):
            if rules.distance_from(search.center, climb) <= search.radius_m:
                climbs.append(climb)
    # Passages : toutes tes sorties passées par le pied puis le haut, pas
    # seulement celles où la montée ressort dans la zone (bruit de l'altitude).
    return [
        replace(climb, runs=max(1, sum(rules.passes_through(track, climb) for track in tracks)))
        for climb in rules.merge_runs(climbs)
    ]


def _cos(latitude: float) -> float:
    return math.cos(math.radians(latitude))


def _activity_samples(db: Session, activity_id: UUID) -> list[rules.Point]:
    key = str(activity_id)
    fingerprint = tuple(sorted(
        (stream_type, size or 0)
        for stream_type, size in db.execute(
            select(ActivityStream.stream_type, func.length(ActivityStream.data)).where(
                ActivityStream.activity_id == activity_id, ActivityStream.stream_type.in_(_STREAMS)
            )
        )
    ))
    with _lock:
        cached = _TRACK_CACHE.get(key)
        if cached is not None and cached[0] == fingerprint:
            _TRACK_CACHE.move_to_end(key)
            return cached[1]
    streams = {
        stream_type: data
        for stream_type, data in db.execute(
            select(ActivityStream.stream_type, ActivityStream.data).where(
                ActivityStream.activity_id == activity_id, ActivityStream.stream_type.in_(_STREAMS)
            )
        )
        if isinstance(data, list)
    }
    samples: list[rules.Point] = []
    if len(streams) == 3:
        points = [
            (lat, lon, ele)
            for lat, lon, ele in zip(streams["latitude"], streams["longitude"], streams["altitude"])
            if isinstance(lat, (int, float)) and isinstance(lon, (int, float)) and lat and lon
        ]
        samples = rules.resample_track(points)
    with _lock:
        _TRACK_CACHE[key] = (fingerprint, samples)
        while len(_TRACK_CACHE) > _TRACK_CACHE_MAX:
            _TRACK_CACHE.popitem(last=False)
    return samples


# ---------------------------------------------------------------- carte (en ligne)


def _ways(search: Search) -> list[overpass.OsmWay]:
    key = (round(search.center[0], 3), round(search.center[1], 3), search.radius_m)
    now = time.monotonic()
    with _lock:
        cached = _MAP_CACHE.get(key)
        if cached is not None and now - cached[0] < _MAP_TTL_S:
            return cached[1]
    ways = overpass.fetch_ways(search.center[0], search.center[1], search.radius_m)
    with _lock:
        _MAP_CACHE[key] = (now, ways)
        while len(_MAP_CACHE) > 30:
            _MAP_CACHE.popitem(last=False)
    return ways


def _map_climbs(search: Search) -> list[rules.Climb]:
    chains = rules.chain_ways(_ways(search))
    limit = search.radius_m * 1.15
    step = rules.STEP_M
    pieces: list[tuple[rules.WayChain, list[rules.Position]]] = []
    for step in (rules.STEP_M, 40.0, 50.0):
        pieces = []
        for chain in chains:
            inside: list[rules.Position] = []
            for position in rules.resample(chain.positions, step):
                if haversine_m(search.center[0], search.center[1], *position) <= limit:
                    inside.append(position)
                    continue
                if len(inside) >= 3:
                    pieces.append((chain, inside))
                inside = []
            if len(inside) >= 3:
                pieces.append((chain, inside))
        if sum(len(piece) for _chain, piece in pieces) <= _MAX_MAP_POINTS:
            break
    heights = _elevations([position for _chain, piece in pieces for position in piece])
    climbs: list[rules.Climb] = []
    for chain, piece in pieces:
        samples = [(lat, lon, heights.get(_round(lat, lon))) for lat, lon in piece]
        for part in _complete_runs(samples):
            if search.downhill:
                part = list(reversed(part))
            for climb in rules.find_climbs(
                part, low=search.low, high=search.high, min_length=search.min_length,
                step=step, smooth=1, both_ways=not search.downhill,
            ):
                if rules.distance_from(search.center, climb) <= search.radius_m:
                    climbs.append(replace(climb, name=chain.name))
    kept: list[rules.Climb] = []
    for climb in sorted(climbs, key=lambda item: -item.length_m):
        if not any(rules.same_place(climb, other) or rules.overlaps(climb, other) for other in kept):
            kept.append(climb)
    return kept


def _complete_runs(samples: list[tuple[float, float, float | None]]) -> list[list[rules.Point]]:
    runs: list[list[rules.Point]] = []
    current: list[rules.Point] = []
    for lat, lon, ele in samples:
        if ele is None:
            if len(current) >= 3:
                runs.append(current)
            current = []
            continue
        current.append((lat, lon, ele))
    if len(current) >= 3:
        runs.append(current)
    return runs


def _round(lat: float, lon: float) -> tuple[float, float]:
    return round(lat, 5), round(lon, 5)


def _elevations(positions: list[rules.Position]) -> dict[tuple[float, float], float | None]:
    keys = list(dict.fromkeys(_round(lat, lon) for lat, lon in positions))
    with _lock:
        missing = [key for key in keys if key not in _ELEVATION_CACHE]
    if missing:
        values = route_planner.elevations(missing)
        with _lock:
            if len(_ELEVATION_CACHE) + len(missing) > _ELEVATION_CACHE_MAX:
                _ELEVATION_CACHE.clear()
            _ELEVATION_CACHE.update(zip(missing, values))
    with _lock:
        return {key: _ELEVATION_CACHE.get(key) for key in keys}


# ---------------------------------------------------------------- séance


def session_target(db: Session, athlete_profile_id: UUID, session: TrainingSession) -> dict[str, Any] | None:
    """Pente, sens et longueur utile pour une séance de côte ou de descente."""

    if session.type not in rules.SLOPE_SESSION_TYPES:
        return None
    band = rules.session_band(session.type, session.description)
    prescription = session.prescription if isinstance(session.prescription, dict) else {}
    target = rules.rep_target(prescription.get("work_structure"))
    profile = db.scalar(select(AthleteProfile).where(AthleteProfile.id == athlete_profile_id))
    estimate = None
    if target is not None and profile is not None and profile.vma:
        climb_profile = load_climb_profile(db, athlete_profile_id=athlete_profile_id)
        factor = climb_profile.factor if climb_profile is not None else generic_factor
        estimate = rules.estimate_length(
            target, session_type=session.type, vma_kmh=float(profile.vma), band=band, factor=factor,
        )
    length = 200
    if estimate is not None:
        length = max((item for item in LENGTHS_M if item <= estimate.meters * 0.85), default=LENGTHS_M[0])
    return {
        "session_id": str(session.id),
        "date": session.date.isoformat(),
        "title": session.title,
        "downhill": session.type in rules.DOWNHILL_TYPES,
        "low": band[0],
        "high": band[1],
        "min_length_m": length,
        "repetitions": target.repetitions if target else None,
        "estimate": None if estimate is None else {
            "meters": estimate.meters,
            "speed_kmh": estimate.speed_kmh,
            "grade": estimate.grade,
            "work_seconds": estimate.work_seconds,
            "return_seconds": estimate.return_seconds,
            "recovery_seconds": estimate.recovery_seconds,
            "note": estimate.note,
        },
    }


def route_draft(start: rules.Position, points: list[rules.Point], name: str) -> dict[str, Any]:
    """Parcours prêt à ouvrir dans l'éditeur : départ → pied de la pente → haut.

    Sans itinéraire trouvé, l'approche est une ligne droite à retoucher.
    """

    foot = (points[0][0], points[0][1])
    try:
        # BRouter de la VM, avec le service public en secours.
        approach = [list(point) for point in route_planner.routed_leg(start, foot, surface="trail")]
        mode = "trail"
    except route_planner.RouteLegError:
        approach = [[start[0], start[1], None], [foot[0], foot[1], None]]
        mode = "straight"
    return {
        "name": name,
        "anchors": [list(start), list(foot), [points[-1][0], points[-1][1]]],
        "legs": [
            {"mode": mode, "points": approach},
            {"mode": "import", "points": [list(point) for point in points]},
        ],
        "waypoints": [],
    }
