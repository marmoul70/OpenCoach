"""Chargement du profil personnel de montée/descente d'un athlète.

Lit les flux détaillés (temps, distance, altitude) des sorties course et
trail des douze derniers mois. Seules les sorties dont le fichier FIT a
été téléchargé ont ces flux : le profil s'enrichit au fil des synchros.

Le calcul relit tous les flux de l'année (plusieurs centaines de
millisecondes) : il est gardé en mémoire par athlète, avec une empreinte
des sorties et de la taille de leurs flux lue sans charger les données.
Une sortie ajoutée, retirée ou complétée change l'empreinte.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from threading import Lock
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity
from opencoach.database.models.activity_detail import ActivityStream
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.services.training_trends import RUNNING_SPORT_TYPES
from opencoach.training.climb_profile import (
    ActivityTrace,
    ClimbProfile,
    build_climb_profile,
)

_LOOKBACK_DAYS = 365
_STREAM_TYPES = ("time", "distance", "altitude")

Fingerprint = tuple[tuple[str, str, str, str, str, int], ...]

_cache: dict[tuple[UUID, datetime | None], tuple[Fingerprint, ClimbProfile | None]] = {}
_lock = Lock()


def clear_climb_profile_cache() -> None:
    with _lock:
        _cache.clear()


def load_climb_profile(
    db: Session,
    *,
    athlete_profile_id: UUID,
    now: datetime | None = None,
    before: datetime | None = None,
) -> ClimbProfile | None:
    """Profil personnel, ou None sans assez de sorties détaillées.

    ``before`` exclut les sorties à partir de cette date (bilan d'une
    course : le profil tel qu'il était avant le départ).
    """

    reference = before or now or datetime.now(timezone.utc)
    since = reference - timedelta(days=_LOOKBACK_DAYS)
    conditions = [
        Activity.athlete_profile_id == athlete_profile_id,
        Activity.sport_type.in_(RUNNING_SPORT_TYPES),
        Activity.start_at >= since.replace(tzinfo=None),
        ActivityStream.stream_type.in_(_STREAM_TYPES),
    ]
    if before is not None:
        conditions.append(Activity.start_at < before.replace(tzinfo=None))

    # Empreinte : sorties retenues (fournisseur et départ comptent pour les
    # doublons) et taille de chaque flux, sans lire leur contenu.
    fingerprint: Fingerprint = tuple(sorted(
        (str(activity_id), str(provider), str(start_at), str(sport), str(stream_type), int(size or 0))
        for activity_id, provider, start_at, sport, stream_type, size in db.execute(
            select(
                Activity.id,
                Activity.provider,
                Activity.start_at,
                Activity.sport_type,
                ActivityStream.stream_type,
                func.length(ActivityStream.data),
            )
            .join(Activity, Activity.id == ActivityStream.activity_id)
            .where(*conditions)
        )
    ))
    key = (athlete_profile_id, before)
    with _lock:
        cached = _cache.get(key)
    if cached is not None and cached[0] == fingerprint:
        return cached[1]

    profile = _build(db, conditions)
    with _lock:
        _cache[key] = (fingerprint, profile)
    return profile


def _build(db: Session, conditions: list) -> ClimbProfile | None:
    rows = db.execute(
        select(ActivityStream.activity_id, ActivityStream.stream_type, ActivityStream.data)
        .join(Activity, Activity.id == ActivityStream.activity_id)
        .where(*conditions)
    ).all()

    streams: dict[UUID, dict[str, list]] = {}
    for activity_id, stream_type, data in rows:
        if isinstance(data, list):
            streams.setdefault(activity_id, {})[stream_type] = data

    complete = [key for key, values in streams.items() if all(name in values for name in _STREAM_TYPES)]
    # Une sortie reçue de deux fournisseurs ne compte qu'une fois.
    activities = deduplicate_activities(
        db.scalars(select(Activity).where(Activity.id.in_(complete))).all()
    )
    traces = [
        ActivityTrace(
            time_s=streams[activity.id]["time"],
            distance_m=streams[activity.id]["distance"],
            altitude_m=streams[activity.id]["altitude"],
        )
        for activity in activities
    ]
    return build_climb_profile(traces)
