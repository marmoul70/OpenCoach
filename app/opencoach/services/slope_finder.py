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
from opencoach.planning.sessions.athlete_swap import WARMUP_MARKER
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
    band, target, estimate, _vma = _session_estimate(db, athlete_profile_id, session)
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
        # Séance encore à faire : seule celle-ci peut être faite sur une côte et validée.
        "to_do": session.status == "planned",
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


def _session_estimate(
    db: Session, athlete_profile_id: UUID, session: TrainingSession,
) -> tuple[tuple[int, int], rules.RepTarget | None, rules.LengthEstimate | None, float | None]:
    band = rules.session_band(session.type, session.description)
    prescription = session.prescription if isinstance(session.prescription, dict) else {}
    target = rules.rep_target(prescription.get("work_structure"))
    profile = db.scalar(select(AthleteProfile).where(AthleteProfile.id == athlete_profile_id))
    vma = float(profile.vma) if profile is not None and profile.vma else None
    estimate = None
    if target is not None and vma:
        climb_profile = load_climb_profile(db, athlete_profile_id=athlete_profile_id)
        factor = climb_profile.factor if climb_profile is not None else generic_factor
        estimate = rules.estimate_length(target, session_type=session.type, vma_kmh=vma, band=band, factor=factor)
    return band, target, estimate, vma


def _phase_seconds(session: TrainingSession, phases: set[str], *, other: bool = False) -> float | None:
    """Durée des blocs de ces phases (ou de toutes les autres avec ``other``)."""

    prescription = session.prescription if isinstance(session.prescription, dict) else {}
    minutes = sum(
        float(block.get("duration_minutes") or 0)
        for block in prescription.get("blocks") or []
        if isinstance(block, dict) and (block.get("phase") in phases) != other
    )
    return minutes * 60 or None


def _approach(start: rules.Position, foot: rules.Position) -> tuple[list[list], str]:
    try:
        # BRouter de la VM, avec le service public en secours.
        return [list(point) for point in route_planner.routed_leg(start, foot, surface="trail")], "trail"
    except route_planner.RouteLegError:
        return [[start[0], start[1], None], [foot[0], foot[1], None]], "straight"


def _warmup_speed(session: TrainingSession) -> float | None:
    """Allure d'échauffement de la séance (m/s), milieu de la fourchette de son bloc."""

    prescription = session.prescription if isinstance(session.prescription, dict) else {}
    for block in prescription.get("blocks") or []:
        if not isinstance(block, dict) or block.get("phase") != "warmup":
            continue
        for item in (block.get("intensity") or {}).get("targets") or []:
            low, high = item.get("speed_min_kmh"), item.get("speed_max_kmh")
            if isinstance(low, (int, float)) and isinstance(high, (int, float)) and 4 <= low <= high <= 25:
                return (low + high) / 2 / 3.6
    return None


def _router(start: rules.Position) -> route_planner.LoopRouter | None:
    try:
        return route_planner.LoopRouter(start, surface="trail")
    except route_planner.RouteLegError:
        return None


def _detoured(
    router: route_planner.LoopRouter | None,
    a: rules.Position,
    b: rules.Position,
    direct: list,
    target_m: float | None,
    *,
    side: int,
    easy: float,
) -> list[list]:
    """Le trajet de A à B, allongé par un détour s'il est trop court pour la durée voulue.

    Rend un ou deux tronçons (A→W, W→B). Sur la VM, jusqu'à trois essais en
    corrigeant la taille du détour ; sur le service public, un seul. Sans
    détour satisfaisant, le chemin direct.
    """

    direct_m = rules.track_length(direct)
    if router is None or not target_m or direct_m >= target_m - rules.DETOUR_MIN_GAP_S * easy:
        return [direct]
    straight = haversine_m(a[0], a[1], b[0], b[1])
    # Les chemins font des tours : on vise à vol d'oiseau la longueur divisée par leur sinuosité.
    winding = min(max(direct_m / straight, 1.15), 1.8) if straight > 50 else 1.3
    sum_m = target_m * rules.DETOUR_AIM / winding
    best: tuple[float, list[list]] | None = None
    for attempt in range(3 if router.local else 1):
        via = rules.detour_via(a, b, sum_m, side, angle=(90, 70, 110)[attempt])
        try:
            routed = router([a, via, b])
        except route_planner.RouteLegError:
            routed = None
        if routed is None:
            continue
        length = rules.track_length(routed.points)
        score = rules.detour_score(length, target_m)
        if best is None or score < best[0]:
            best = (score, list(rules.split_at(routed.points, via)))
        if rules.detour_fits(length, target_m):
            break
        sum_m *= target_m * rules.DETOUR_AIM / max(length, 1.0)
    if best is None or rules.detour_score(direct_m, target_m) <= best[0]:
        return [direct]
    return best[1]


def session_workout(
    db: Session, athlete_profile_id: UUID, session: TrainingSession,
    start: rules.Position, points: list[rules.Point], name: str, climb_m: float | None = None,
) -> dict[str, Any] | None:
    """La séance faite sur une pente, depuis un lieu : aller, répétitions, retour au même lieu.

    L'aller vise la durée de l'échauffement, le retour celle de la fin de séance,
    par un détour si le chemin direct est trop court ; ils passent de part et
    d'autre pour ne pas refaire exactement le même chemin.

    ``points`` suivent le sens de l'effort (du pied au sommet, ou du haut vers
    le bas pour une descente). Le temps total peut dépasser le temps prévu :
    il est dit, jamais caché.
    """

    if session.type not in rules.SLOPE_SESSION_TYPES:
        return None
    _band, target, estimate, vma = _session_estimate(db, athlete_profile_id, session)
    repetitions = target.repetitions if target else 4
    foot = (points[0][0], points[0][1])
    direct, mode = _approach(start, foot)
    warmup = _phase_seconds(session, {"warmup"})
    after = _phase_seconds(session, {"warmup", "main"}, other=True)
    easy = _warmup_speed(session) or (vma or 12.0) * rules.EASY_RUN_VMA_SHARE / 3.6
    # L'aller dure l'échauffement, le retour la fin de séance : détour si le chemin direct est trop court,
    # l'aller d'un côté, le retour de l'autre (jamais exactement le même chemin).
    router = _router(start) if mode != "straight" else None
    go = _detoured(router, start, foot, direct, warmup * easy if warmup else None, side=1, easy=easy)
    # Le retour va dans l'autre sens : « sa gauche » est la droite de l'aller, donc le même côté (+1)
    # le fait passer de l'autre côté (avec −1, il repassait par le point de détour de l'aller).
    come = _detoured(router, foot, start, list(reversed(direct)), after * easy if after else None, side=1, easy=easy)
    plan = rules.workout_plan(
        climb_m=climb_m or rules.track_length(points),
        approach_m=sum(rules.track_length(leg) for leg in go),
        back_m=sum(rules.track_length(leg) for leg in come),
        repetitions=repetitions,
        estimate=estimate,
        warmup_seconds=warmup,
        after_seconds=after,
        planned_seconds=(session.duration_minutes or 0) * 60 or None,
        easy_speed=easy,
        downhill=session.type in rules.DOWNHILL_TYPES,
    )
    effort = [list(point) for point in rules.cut_to_length(points, plan.rep_m)]
    turn = (effort[-1][0], effort[-1][1])
    anchors: list[list[float]] = [list(start)]
    legs: list[dict[str, Any]] = []
    for leg in go:
        anchors.append([leg[-1][0], leg[-1][1]])
        legs.append({"mode": mode, "points": [list(point) for point in leg]})
    anchors[-1] = list(foot)
    for _ in range(repetitions):
        anchors += [list(turn), list(foot)]
        legs += [{"mode": "import", "points": effort}, {"mode": "import", "points": list(reversed(effort))}]
    for leg in come:
        anchors.append([leg[-1][0], leg[-1][1]])
        legs.append({"mode": mode, "points": [list(point) for point in leg]})
    anchors[-1] = list(start)
    return {
        "draft": {
            "name": name, "anchors": anchors, "legs": legs,
            "waypoints": slope_waypoints(foot, turn, downhill=session.type in rules.DOWNHILL_TYPES),
        },
        "plan": {
            "repetitions": plan.repetitions,
            "rep_m": plan.rep_m,
            "climb_m": plan.climb_m,
            "work_seconds": plan.work_seconds,
            "rest_seconds": plan.rest_seconds,
            "approach_m": plan.approach_m,
            "approach_seconds": plan.approach_seconds,
            "warmup_seconds": plan.warmup_seconds,
            "back_m": plan.back_m,
            "back_seconds": plan.back_seconds,
            "after_seconds": plan.after_seconds,
            "total_seconds": plan.total_seconds,
            "planned_seconds": plan.planned_seconds,
            "notes": list(plan.notes),
            "warmup_minutes": int(round(warmup / 60)) if warmup else None,
            "warmup_needed_minutes": plan.warmup_needed_minutes,
            "straight": mode == "straight",
            "approach_detour": len(go) > 1,
            "back_detour": len(come) > 1,
        },
    }


MAX_WARMUP_MINUTES = rules.MAX_WARMUP_MINUTES


def warmup_minutes(session: TrainingSession) -> int | None:
    """Durée du bloc d'échauffement de la séance (min), None sans échauffement."""

    prescription = session.prescription if isinstance(session.prescription, dict) else {}
    for block in prescription.get("blocks") or []:
        if isinstance(block, dict) and block.get("phase") == "warmup":
            return int(block.get("duration_minutes") or 0)
    return None


def extend_warmup(db: Session, athlete_profile_id: UUID, session_id: UUID, minutes: int) -> TrainingSession:
    """Allonge l'échauffement d'une séance de pente à faire (choix de l'athlète, jamais automatique).

    Le bloc d'échauffement et la durée de la séance grandissent d'autant ; le
    reste ne change pas. Une valeur plus courte que l'actuelle est refusée.
    """

    row = db.scalar(select(TrainingSession).where(
        TrainingSession.id == session_id,
        TrainingSession.athlete_profile_id == athlete_profile_id,
    ))
    if row is None or row.type not in rules.SLOPE_SESSION_TYPES or row.status != "planned":
        raise LookupError("Cette séance ne se fait pas sur une pente.")
    prescription = dict(row.prescription or {})
    blocks = [dict(block) if isinstance(block, dict) else block for block in prescription.get("blocks") or []]
    warmup = next((block for block in blocks if isinstance(block, dict) and block.get("phase") == "warmup"), None)
    if warmup is None:
        raise ValueError("Cette séance n'a pas d'échauffement à allonger.")
    current = int(warmup.get("duration_minutes") or 0)
    if not current < minutes <= MAX_WARMUP_MINUTES:
        raise ValueError(f"Choisis un échauffement de {current + 1} à {MAX_WARMUP_MINUTES} min.")
    warmup["duration_minutes"] = minutes
    prescription["blocks"] = blocks
    # Repère d'un choix de l'athlète : gardé quand la semaine est refaite (planning/sessions/athlete_swap.py).
    extended = dict(prescription.get(WARMUP_MARKER) or {"from": current})
    extended["to"] = minutes
    prescription[WARMUP_MARKER] = extended
    row.prescription = prescription
    row.duration_minutes = (row.duration_minutes or 0) + minutes - current
    db.commit()
    return row


def slope_waypoints(
    start: rules.Position, end: rules.Position, *, downhill: bool = False,
) -> list[dict[str, Any]]:
    """Repères du début et de la fin de l'effort, gardés par COROS dans le parcours.

    La montre prévient à l'approche d'un repère : l'athlète sait où lancer sa
    répétition. Noms courts, lisibles sur l'écran de la montre.
    """

    names = ("Début descente", "Bas descente") if downhill else ("Début côte", "Haut côte")
    return [
        {"name": names[0], "latitude": round(start[0], 6), "longitude": round(start[1], 6)},
        {"name": names[1], "latitude": round(end[0], 6), "longitude": round(end[1], 6)},
    ]


def _ends_lower(points: list[rules.Point]) -> bool:
    first, last = points[0][2], points[-1][2]
    return first is not None and last is not None and last < first


def route_draft(start: rules.Position, points: list[rules.Point], name: str) -> dict[str, Any]:
    """Parcours prêt à ouvrir dans l'éditeur : départ → pied de la pente → haut.

    Sans itinéraire trouvé, l'approche est une ligne droite à retoucher.
    """

    foot = (points[0][0], points[0][1])
    approach, mode = _approach(start, foot)
    return {
        "name": name,
        "anchors": [list(start), list(foot), [points[-1][0], points[-1][1]]],
        "legs": [
            {"mode": mode, "points": approach},
            {"mode": "import", "points": [list(point) for point in points]},
        ],
        # Trace dans le sens de l'effort : si elle finit plus bas, c'est une descente.
        "waypoints": slope_waypoints(
            foot, (points[-1][0], points[-1][1]), downhill=_ends_lower(points),
        ),
    }
