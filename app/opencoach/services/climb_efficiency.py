"""Ta montée : lecture des sorties à pied de l'année (temps, distance, altitude, FC) pour la carte de Forme.

Les tronçons de montée de chaque sortie sont gardés en mémoire par sortie (empreinte = taille des flux) : seules
les sorties nouvelles ou complétées sont relues. Le modèle lui-même se recalcule en quelques millisecondes.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from threading import Lock
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, AthleteProfile
from opencoach.database.models.activity_detail import ActivityStream
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.services.training_trends import RUNNING_SPORT_TYPES
from opencoach.training.climb_efficiency import (
    MODEL_DAYS,
    RECENT_DAYS,
    ClimbEfficiency,
    ClimbSegment,
    Trace,
    climb_efficiency,
    climb_segments,
)

_STREAM_TYPES = ("time", "distance", "altitude", "heartrate")
_ZONES = (("z2", "zone 2"), ("z3", "zone 3"), ("z4", "zone 4"))

_cache: dict[UUID, tuple[int, list[ClimbSegment]]] = {}
_lock = Lock()


def clear_climb_efficiency_cache() -> None:
    with _lock:
        _cache.clear()


def _zone_tops(profile: AthleteProfile | None) -> dict[str, int]:
    zones = (profile.heart_rate_zones if profile is not None else None) or {}
    tops: dict[str, int] = {}
    for key, _label in _ZONES:
        value = (zones.get(key) or {}).get("max_bpm")
        if isinstance(value, (int, float)) and value > 0:
            tops[key] = int(value)
    return tops


def load_climb_efficiency(
    db: Session,
    *,
    athlete_profile_id: UUID,
    today: date | None = None,
    recent_days: int = RECENT_DAYS,
) -> ClimbEfficiency | None:
    today = today or datetime.now(timezone.utc).date()
    since = datetime.combine(today - timedelta(days=MODEL_DAYS), datetime.min.time())
    conditions = (
        Activity.athlete_profile_id == athlete_profile_id,
        Activity.sport_type.in_(RUNNING_SPORT_TYPES),
        Activity.start_at >= since,
        ActivityStream.stream_type.in_(_STREAM_TYPES),
    )
    sizes: dict[UUID, dict[str, int]] = {}
    for activity_id, stream_type, size in db.execute(
        select(ActivityStream.activity_id, ActivityStream.stream_type, func.length(ActivityStream.data))
        .join(Activity, Activity.id == ActivityStream.activity_id)
        .where(*conditions)
    ):
        sizes.setdefault(activity_id, {})[stream_type] = int(size or 0)
    complete = [key for key, value in sizes.items() if all(name in value for name in _STREAM_TYPES)]
    activities = deduplicate_activities(db.scalars(select(Activity).where(Activity.id.in_(complete))).all()) if complete else []

    segments: list[ClimbSegment] = []
    missing: list[Activity] = []
    with _lock:
        for activity in activities:
            fingerprint = sum(sizes[activity.id].values())
            cached = _cache.get(activity.id)
            if cached is not None and cached[0] == fingerprint:
                segments.extend(cached[1])
            else:
                missing.append(activity)
    if missing:
        rows = db.execute(
            select(ActivityStream.activity_id, ActivityStream.stream_type, ActivityStream.data)
            .where(ActivityStream.activity_id.in_([item.id for item in missing]), ActivityStream.stream_type.in_(_STREAM_TYPES))
        ).all()
        streams: dict[UUID, dict[str, list]] = {}
        for activity_id, stream_type, data in rows:
            if isinstance(data, list):
                streams.setdefault(activity_id, {})[stream_type] = data
        for activity in missing:
            values = streams.get(activity.id, {})
            start = activity.start_at_local or activity.start_at
            found: list[ClimbSegment] = []
            if start is not None and all(name in values for name in _STREAM_TYPES):
                found = climb_segments(Trace(
                    day=start.date(),
                    time_s=values["time"],
                    distance_m=values["distance"],
                    altitude_m=values["altitude"],
                    heart_rate=values["heartrate"],
                ))
            with _lock:
                _cache[activity.id] = (sum(sizes[activity.id].values()), found)
            segments.extend(found)

    profile = db.scalar(select(AthleteProfile).where(AthleteProfile.id == athlete_profile_id))
    tops = _zone_tops(profile)
    if not tops:
        return None
    return climb_efficiency(segments, today=today, zone_tops=tops, recent_days=recent_days)
