"""Carte de chaleur de l'athlète : lit les traces GPS, gardées en mémoire par athlète.

Toutes les sorties à pied ou à vélo avec une trace, sans doublon entre fournisseurs.
Recalculée seulement quand des traces s'ajoutent ou changent (empreinte = nombre et
taille des flux de latitude, lue sans charger les données).
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, ActivityStream
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.planning.activity_track import is_on_foot
from opencoach.planning.personal_heatmap import heatmap_lines

_CACHE: dict[UUID, tuple[tuple[int, int], dict[str, Any]]] = {}


def clear_personal_heatmap_cache() -> None:
    _CACHE.clear()


def _fingerprint(db: Session, athlete_profile_id: UUID) -> tuple[int, int]:
    count, size = db.execute(
        select(func.count(), func.coalesce(func.sum(func.length(ActivityStream.data)), 0))
        .select_from(ActivityStream)
        .join(Activity, Activity.id == ActivityStream.activity_id)
        .where(Activity.athlete_profile_id == athlete_profile_id, ActivityStream.stream_type == "latitude")
    ).one()
    return int(count or 0), int(size or 0)


def personal_heatmap(db: Session, athlete_profile_id: UUID) -> dict[str, Any]:
    fingerprint = _fingerprint(db, athlete_profile_id)
    cached = _CACHE.get(athlete_profile_id)
    if cached is not None and cached[0] == fingerprint:
        return cached[1]

    with_track = set(
        db.scalars(
            select(ActivityStream.activity_id)
            .join(Activity, Activity.id == ActivityStream.activity_id)
            .where(Activity.athlete_profile_id == athlete_profile_id, ActivityStream.stream_type == "latitude")
        ).all()
    )
    activities = [
        activity
        for activity in db.scalars(select(Activity).where(Activity.athlete_profile_id == athlete_profile_id)).all()
        if activity.id in with_track
    ]
    lines: list[str] = []
    kept = 0
    for activity in deduplicate_activities(activities):
        if not is_on_foot(activity.sport_type):
            continue
        streams = dict(
            db.execute(
                select(ActivityStream.stream_type, ActivityStream.data).where(
                    ActivityStream.activity_id == activity.id,
                    ActivityStream.stream_type.in_(("latitude", "longitude")),
                )
            ).all()
        )
        if not streams.get("latitude") or not streams.get("longitude"):
            continue
        found = heatmap_lines(streams["latitude"], streams["longitude"])
        if found:
            kept += 1
            lines.extend(found)
    result = {"activities": kept, "lines": lines}
    _CACHE[athlete_profile_id] = (fingerprint, result)
    return result
