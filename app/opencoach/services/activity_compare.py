"""Comparateur de deux sorties : données lues en base, calculs dans `training/activity_compare.py`."""

from __future__ import annotations

from datetime import timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models.activity import Activity
from opencoach.database.models.activity_detail import ActivityStream
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.database.repositories.sql_activity_detail import SqlActivityDetailRepository
from opencoach.training.activity_compare import (
    COMPARABLE_OVERLAP,
    clean_series,
    comparable_length,
    compare_series,
    compare_summary,
    sample_track,
    samples_overlap,
)
from opencoach.training.activity_segments import detect_climbs
from opencoach.training.route_passages import build_track, index_at_distance, same_route, segment_duration

RECENT_COUNT = 20
_TRACK_STREAMS = ("latitude", "longitude", "distance")
# Trace réduite (un point tous les 100 m) de chaque sortie, avec l'empreinte des flux qui l'ont donnée.
_SAMPLE_CACHE: dict[str, tuple[tuple[tuple[str, int], ...], list[tuple[float, float]] | None]] = {}
_SAMPLE_CACHE_SIZE = 2000


def clear_sample_cache() -> None:
    _SAMPLE_CACHE.clear()


def _sampled_tracks(db: Session, activity_ids: list[UUID]) -> dict[str, list[tuple[float, float]] | None]:
    """Traces réduites des sorties : seules celles jamais vues ou changées sont relues en base."""

    from opencoach.services.route_passages import _key

    sizes: dict[str, list[tuple[str, int]]] = {}
    for chunk_start in range(0, len(activity_ids), 400):
        chunk = activity_ids[chunk_start:chunk_start + 400]
        for activity_id, stream_type, size in db.execute(
            select(ActivityStream.activity_id, ActivityStream.stream_type, func.length(ActivityStream.data)).where(
                ActivityStream.activity_id.in_(chunk), ActivityStream.stream_type.in_(_TRACK_STREAMS)
            )
        ):
            sizes.setdefault(_key(activity_id), []).append((stream_type, size or 0))
    result: dict[str, list[tuple[float, float]] | None] = {}
    for activity_id in activity_ids:
        key = _key(activity_id)
        fingerprint = tuple(sorted(sizes.get(key, [])))
        cached = _SAMPLE_CACHE.get(key)
        if cached is not None and cached[0] == fingerprint:
            result[key] = cached[1]
            continue
        streams = {
            stream_type: data
            for stream_type, data in db.execute(
                select(ActivityStream.stream_type, ActivityStream.data).where(
                    ActivityStream.activity_id == activity_id, ActivityStream.stream_type.in_(_TRACK_STREAMS)
                )
            )
        }
        points = (
            sample_track(streams["latitude"], streams["longitude"], streams["distance"])
            if all(name in streams for name in _TRACK_STREAMS) else None
        )
        if len(_SAMPLE_CACHE) >= _SAMPLE_CACHE_SIZE:
            _SAMPLE_CACHE.clear()
        _SAMPLE_CACHE[key] = (fingerprint, points)
        result[key] = points
    return result


def _owned(db: Session, athlete_profile_id: UUID, activity_id: UUID) -> Activity:
    activity = db.get(Activity, activity_id)
    if activity is None or activity.athlete_profile_id != athlete_profile_id:
        raise LookupError("Sortie introuvable.")
    return activity


def _streams(db: Session, activity_id: UUID) -> dict[str, list]:
    return {
        stream_type: data
        for stream_type, data in db.execute(
            select(ActivityStream.stream_type, ActivityStream.data).where(
                ActivityStream.activity_id == activity_id,
                ActivityStream.stream_type.in_(("latitude", "longitude", "time", "distance", "heartrate")),
            )
        )
    }


def _family(sport_type: str) -> str:
    return "trail" if "trail" in (sport_type or "").lower() else (sport_type or "").lower()


def _card(activity: Activity) -> dict[str, Any]:
    start = activity.start_at_local or activity.start_at
    moving = activity.moving_time_seconds or activity.elapsed_time_seconds
    pace = moving / (activity.distance_m / 1000) if moving and activity.distance_m else None
    return {
        "id": str(activity.id),
        "provider": activity.provider,
        "provider_activity_id": activity.provider_activity_id,
        "name": activity.name,
        "date": start.date().isoformat(),
        "sport_type": activity.sport_type,
        "distance_km": None if not activity.distance_m else round(activity.distance_m / 1000, 2),
        "moving_seconds": moving,
        "pace_s_per_km": None if pace is None else round(pace, 1),
        "elevation_gain_m": None if activity.elevation_gain_m is None else round(activity.elevation_gain_m),
        "average_heart_rate": None if activity.average_heart_rate is None else round(activity.average_heart_rate),
        "average_cadence": None if activity.average_cadence is None else round(activity.average_cadence),
    }


def compare_candidates(db: Session, athlete_profile_id: UUID, activity_id: UUID) -> dict[str, list]:
    """Sorties comparables seulement : même trace (70 % en commun au moins) et longueur à ±25 %."""

    from opencoach.services.route_passages import _boxes, _key

    activity = _owned(db, athlete_profile_id, activity_id)
    own = _streams(db, activity.id)
    if not all(key in own for key in ("latitude", "longitude", "distance")) or not activity.distance_m:
        return {"same_place": [], "recent": []}
    reference = (own["latitude"], own["longitude"], own["distance"])
    boxes = _boxes(db, athlete_profile_id)
    own_box = boxes.get(_key(activity.id))
    candidates = [
        item
        for item in deduplicate_activities(list(db.scalars(
            select(Activity).where(Activity.athlete_profile_id == athlete_profile_id, Activity.id != activity.id)
        )))
        if _family(item.sport_type) == _family(activity.sport_type)
        and comparable_length(activity.distance_m, item.distance_m)
        and abs(item.start_at.replace(tzinfo=None) - activity.start_at.replace(tzinfo=None)) > timedelta(minutes=10)
        and _key(item.id) in boxes
        and (own_box is None or _boxes_meet(own_box, boxes[_key(item.id)]))
    ]
    scored: list[tuple[float, Activity]] = []
    reference_points = sample_track(*reference)
    tracks = _sampled_tracks(db, [item.id for item in candidates])
    for item in candidates:
        points = tracks.get(_key(item.id))
        if points is None:
            continue
        overlap = samples_overlap(reference_points, points)
        if overlap >= COMPARABLE_OVERLAP:
            scored.append((overlap, item))
    scored.sort(key=lambda pair: (-round(pair[0], 1), -pair[1].start_at.timestamp()))
    return {"same_place": [_card(item) for _, item in scored[:RECENT_COUNT]], "recent": []}


def _boxes_meet(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> bool:
    """Emprises qui se recouvrent : sinon, inutile de lire la trace."""

    return not (a[1] < b[0] or b[1] < a[0] or a[3] < b[2] or b[3] < a[2])


def compare_activities(db: Session, athlete_profile_id: UUID, activity_id: UUID, other_id: UUID) -> dict[str, Any]:
    """Les deux sorties côte à côte : chiffres, courbes au fil de la distance, montées et descentes."""

    first = _owned(db, athlete_profile_id, activity_id)
    second = _owned(db, athlete_profile_id, other_id)
    streams_a, streams_b = _streams(db, first.id), _streams(db, second.id)
    series_a = clean_series(streams_a.get("distance"), streams_a.get("time"), streams_a.get("heartrate"))
    series_b = clean_series(streams_b.get("distance"), streams_b.get("time"), streams_b.get("heartrate"))

    track_a = track_b = None
    if all(key in streams_a for key in ("latitude", "longitude", "time", "distance")):
        track_a = build_track("a", streams_a["latitude"], streams_a["longitude"], streams_a["time"], streams_a["distance"])
    if all(key in streams_b for key in ("latitude", "longitude", "time", "distance")):
        track_b = build_track("b", streams_b["latitude"], streams_b["longitude"], streams_b["time"], streams_b["distance"])
    on_same_route = bool(track_a and track_b and same_route(track_a, track_b))

    segments: list[dict[str, Any]] = []
    if track_a and track_b:
        detail = SqlActivityDetailRepository(db).get_activity_detail(athlete_profile_id, first.id)
        for climb in detect_climbs(detail):
            start_index = index_at_distance(track_a, climb["start_distance_m"])
            end_index = index_at_distance(track_a, climb["end_distance_m"])
            start = (track_a.latitudes[start_index], track_a.longitudes[start_index])
            end = (track_a.latitudes[end_index], track_a.longitudes[end_index])
            expected = track_a.distances[end_index] - track_a.distances[start_index]
            if expected <= 0:
                continue
            own = segment_duration(track_a, start, end, expected)
            other = segment_duration(track_b, start, end, expected)
            if own is None or other is None:
                continue
            segments.append({
                "kind": climb["kind"],
                "start_km": round(climb["start_distance_m"] / 1000, 2),
                "end_km": round(climb["end_distance_m"] / 1000, 2),
                "elevation_m": climb.get("elevation_m"),
                "seconds_a": round(own),
                "seconds_b": round(other),
            })

    biggest = None
    if segments:
        top = max(segments, key=lambda item: abs(item["seconds_b"] - item["seconds_a"]))
        label = "dans la montée" if top["kind"] == "climb" else "dans la descente"
        where = f"{label} du km {top['start_km']:.1f}".replace(".", ",")
        biggest = (where, top["seconds_b"] - top["seconds_a"])

    card_a, card_b = _card(first), _card(second)
    points = compare_series(series_a, series_b, same_route=on_same_route) if series_a and series_b else []
    return {
        "a": card_a,
        "b": card_b,
        "same_route": on_same_route,
        "summary": compare_summary(
            same_route=on_same_route,
            time_a=card_a["moving_seconds"], time_b=card_b["moving_seconds"],
            hr_a=card_a["average_heart_rate"], hr_b=card_b["average_heart_rate"],
            biggest_segment=biggest,
        ),
        "points": [
            {"km": p.km, "pace_a": p.pace_a, "pace_b": p.pace_b, "hr_a": p.hr_a, "hr_b": p.hr_b, "gap_s": p.gap_s}
            for p in points
        ],
        "segments": segments,
    }
