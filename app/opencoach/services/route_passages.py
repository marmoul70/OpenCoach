"""Tes passages : temps sur les mêmes montées, descentes et boucles que cette sortie."""

from __future__ import annotations

from collections import OrderedDict
from typing import Any
from uuid import UUID

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, ActivityStream
from opencoach.database.repositories import SqlActivityDetailRepository
from opencoach.database.repositories.activity_dedup import DUPLICATE_WINDOW, deduplicate_activities
from opencoach.training.activity_segments import detect_climbs, is_running_sport
from opencoach.training.route_passages import (
    Track,
    bounding_box_contains,
    build_track,
    index_at_distance,
    same_route,
    segment_duration,
)

MAX_EFFORTS = 10

_WALK_HINTS = ("marche", "walk", "hike", "randonn")


def _family(sport_type: str | None) -> str:
    """Marche et course ne se comparent pas entre elles."""

    name = (sport_type or "").lower()
    return "walk" if any(hint in name for hint in _WALK_HINTS) else "run"

# Emprise GPS de chaque sortie, par athlète, recalculée quand des traces s'ajoutent.
_BOX_CACHE: dict[UUID, tuple[int, dict[str, tuple[float, float, float, float]]]] = {}


def _key(activity_id: UUID | str) -> str:
    return activity_id.hex if isinstance(activity_id, UUID) else str(activity_id).replace("-", "")


def _boxes(db: Session, athlete_profile_id: UUID) -> dict[str, tuple[float, float, float, float]]:
    count = db.scalar(
        select(func.count())
        .select_from(ActivityStream)
        .join(Activity, Activity.id == ActivityStream.activity_id)
        .where(Activity.athlete_profile_id == athlete_profile_id, ActivityStream.stream_type == "latitude")
    ) or 0
    cached = _BOX_CACHE.get(athlete_profile_id)
    if cached is not None and cached[0] == count:
        return cached[1]
    rows = db.execute(
        text(
            """
            select s.activity_id, s.stream_type, min(j.value), max(j.value)
            from activity_streams s
            join activities a on a.id = s.activity_id, json_each(s.data) j
            where a.athlete_profile_id = :athlete
              and s.stream_type in ('latitude', 'longitude')
              and j.value is not null and j.value != 0
            group by s.activity_id, s.stream_type
            """
        ),
        {"athlete": _key(athlete_profile_id)},
    ).all()
    partial: dict[str, dict[str, tuple[float, float]]] = {}
    for activity_id, stream_type, low, high in rows:
        partial.setdefault(_key(activity_id), {})[stream_type] = (float(low), float(high))
    boxes = {
        activity_id: (*values["latitude"], *values["longitude"])
        for activity_id, values in partial.items()
        if "latitude" in values and "longitude" in values
    }
    _BOX_CACHE[athlete_profile_id] = (count, boxes)
    return boxes


# Traces déjà reconstruites (les plus récentes), avec l'empreinte des flux qui les ont données.
_TRACK_CACHE: OrderedDict[str, tuple[tuple[tuple[str, int], ...], Track | None]] = OrderedDict()
_TRACK_CACHE_SIZE = 120
_TRACK_STREAMS = ("latitude", "longitude", "time", "distance")


def clear_track_cache() -> None:
    _TRACK_CACHE.clear()


def _track(db: Session, activity_id: UUID) -> Track | None:
    key = _key(activity_id)
    # Taille de chaque flux, lue sans charger les données : une trace changée ou remplacée est refaite.
    fingerprint = tuple(sorted(
        (stream_type, size or 0)
        for stream_type, size in db.execute(
            select(ActivityStream.stream_type, func.length(ActivityStream.data)).where(
                ActivityStream.activity_id == activity_id, ActivityStream.stream_type.in_(_TRACK_STREAMS)
            )
        )
    ))
    cached = _TRACK_CACHE.get(key)
    if cached is not None and cached[0] == fingerprint:
        _TRACK_CACHE.move_to_end(key)
        return cached[1]
    track = _build_track(db, activity_id)
    _TRACK_CACHE[key] = (fingerprint, track)
    _TRACK_CACHE.move_to_end(key)
    while len(_TRACK_CACHE) > _TRACK_CACHE_SIZE:
        _TRACK_CACHE.popitem(last=False)
    return track


def _build_track(db: Session, activity_id: UUID) -> Track | None:
    streams = {
        stream_type: data
        for stream_type, data in db.execute(
            select(ActivityStream.stream_type, ActivityStream.data).where(
                ActivityStream.activity_id == activity_id,
                ActivityStream.stream_type.in_(_TRACK_STREAMS),
            )
        )
    }
    if len(streams) < 4:
        return None
    return build_track(
        _key(activity_id), streams["latitude"], streams["longitude"], streams["time"], streams["distance"]
    )


def _effort(activity: Activity, seconds: float, current: bool) -> dict[str, Any]:
    start = activity.start_at_local or activity.start_at
    return {
        "activity_id": str(activity.id),
        "provider": activity.provider,
        "provider_activity_id": activity.provider_activity_id,
        "name": activity.name,
        "date": start.date().isoformat(),
        "duration_seconds": round(seconds),
        "current": current,
    }


def _ranking(efforts: list[dict[str, Any]]) -> dict[str, Any]:
    ordered = sorted(efforts, key=lambda effort: effort["duration_seconds"])
    rank = next(index for index, effort in enumerate(ordered, start=1) if effort["current"])
    shown = ordered[:MAX_EFFORTS]
    if not any(effort["current"] for effort in shown):
        shown.append(ordered[rank - 1])
    return {"count": len(ordered), "rank": rank, "efforts": shown}


def activity_passages(db: Session, athlete_profile_id: UUID, activity: Activity) -> dict[str, Any]:
    """Classement de cette sortie sur ses montées/descentes et sur sa boucle."""

    empty: dict[str, Any] = {"segments": [], "route": None}
    if not is_running_sport(activity.sport_type):
        return empty
    reference = _track(db, activity.id)
    if reference is None:
        return empty

    boxes = _boxes(db, athlete_profile_id)
    candidates = [
        candidate
        for candidate in db.scalars(
            select(Activity).where(Activity.athlete_profile_id == athlete_profile_id, Activity.id != activity.id)
        )
        if _key(candidate.id) in boxes
        and is_running_sport(candidate.sport_type)
        and _family(candidate.sport_type) == _family(activity.sport_type)
        # La même sortie remontée par un autre fournisseur n'est pas un autre passage.
        and abs(candidate.start_at.replace(tzinfo=None) - activity.start_at.replace(tzinfo=None)) > DUPLICATE_WINDOW
    ]
    candidates = deduplicate_activities(candidates)
    tracks: dict[str, Track | None] = {}

    def track_of(candidate: Activity) -> Track | None:
        key = _key(candidate.id)
        if key not in tracks:
            tracks[key] = _track(db, candidate.id)
        return tracks[key]

    detail = SqlActivityDetailRepository(db).get_activity_detail(athlete_profile_id, activity.id)
    segments: list[dict[str, Any]] = []
    for climb in detect_climbs(detail):
        start_index = index_at_distance(reference, climb["start_distance_m"])
        end_index = index_at_distance(reference, climb["end_distance_m"])
        start = (reference.latitudes[start_index], reference.longitudes[start_index])
        end = (reference.latitudes[end_index], reference.longitudes[end_index])
        expected = reference.distances[end_index] - reference.distances[start_index]
        own = segment_duration(reference, start, end, expected)
        if own is None or expected <= 0:
            continue
        efforts = [_effort(activity, own, True)]
        for candidate in candidates:
            box = boxes[_key(candidate.id)]
            if not (bounding_box_contains(box, start) and bounding_box_contains(box, end)):
                continue
            other = track_of(candidate)
            seconds = segment_duration(other, start, end, expected) if other else None
            if seconds is not None:
                efforts.append(_effort(candidate, seconds, False))
        if len(efforts) > 1:
            segments.append({
                "kind": climb["kind"],
                "start_distance_m": climb["start_distance_m"],
                "end_distance_m": climb["end_distance_m"],
                **_ranking(efforts),
            })

    route = None
    own_time = activity.moving_time_seconds or activity.elapsed_time_seconds
    if own_time:
        first = (reference.latitudes[0], reference.longitudes[0])
        middle_index = index_at_distance(reference, (reference.distances[0] + reference.distances[-1]) / 2)
        middle = (reference.latitudes[middle_index], reference.longitudes[middle_index])
        efforts = [_effort(activity, own_time, True)]
        for candidate in candidates:
            box = boxes[_key(candidate.id)]
            seconds = candidate.moving_time_seconds or candidate.elapsed_time_seconds
            if not seconds or not (bounding_box_contains(box, first, 0.002) and bounding_box_contains(box, middle, 0.002)):
                continue
            other = track_of(candidate)
            if other is not None and same_route(reference, other):
                efforts.append(_effort(candidate, seconds, False))
        if len(efforts) > 1:
            route = _ranking(efforts)

    return {"segments": segments, "route": route}
