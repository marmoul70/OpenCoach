"""Meilleurs temps de l'année en course à pied (1 km, 5 km, 10 km, semi,
marathon), calculés sur les flux temps et distance de chaque sortie.

Lire les flux de toutes les sorties d'une année est coûteux : le résultat
de chaque sortie est gardé en mémoire avec une empreinte de ses flux
(identifiant et taille), comme les vignettes (``activity_previews``).
Une sortie reçue de deux fournisseurs ne compte qu'une fois.
"""

from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
from datetime import date, datetime
from threading import Lock
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.models.activity_detail import ActivityDetail, ActivityStream, ActivityStreams
from opencoach.training.activity_segments import best_efforts, is_running_sport

DISTANCES = ("1 km", "5 km", "10 km", "Semi", "Marathon")
# En dessous de 2:40 /km, c'est un saut du GPS, pas un record.
FASTEST_PACE_SECONDS = 160
_STREAMS = ("time", "distance")
_MAX_ENTRIES = 3000

Fingerprint = tuple[tuple[str, str, int], ...]
_cache: OrderedDict[str, tuple[Fingerprint, dict[str, int]]] = OrderedDict()
_lock = Lock()


@dataclass(frozen=True, slots=True)
class YearBest:
    label: str
    distance_m: float
    duration_seconds: int
    day: date
    activity_id: str
    provider: str
    provider_activity_id: str
    # Meilleur temps de l'année à la fin de chaque mois écoulé (None avant le premier).
    monthly: tuple[int | None, ...]


def clear_best_efforts_cache() -> None:
    with _lock:
        _cache.clear()


def _efforts(db: Session, activity_id: str, sport_type: str | None) -> dict[str, int]:
    from opencoach.database.models import ActivityStream as StreamModel

    rows = db.execute(
        select(StreamModel.stream_type, StreamModel.data)
        .where(StreamModel.activity_id == UUID(activity_id), StreamModel.stream_type.in_(_STREAMS))
    ).all()
    streams = {kind: ActivityStream(stream_type=kind, data=tuple(data or ())) for kind, data in rows}
    if "time" not in streams or "distance" not in streams:
        return {}
    detail = ActivityDetail(
        provider_activity_id=activity_id,
        streams=ActivityStreams(time=streams["time"], distance=streams["distance"]),
    )
    found: dict[str, int] = {}
    for effort in best_efforts(detail, sport_type)["distances"]:
        if effort["label"] in DISTANCES and effort["pace_seconds_per_km"] >= FASTEST_PACE_SECONDS:
            found[effort["label"]] = int(effort["duration_seconds"])
    return found


def activity_efforts(db: Session, activities: list) -> dict[str, dict[str, int]]:
    """Meilleurs temps (1 km… marathon) de chaque sortie ayant ses flux, gardés en mémoire."""
    from opencoach.database.models import ActivityStream as StreamModel

    if not activities:
        return {}
    fingerprints: dict[str, list[tuple[str, str, int]]] = {}
    for activity_id, stream_id, kind, size in db.execute(
        select(StreamModel.activity_id, StreamModel.id, StreamModel.stream_type, func.length(StreamModel.data))
        .where(StreamModel.activity_id.in_([item.id for item in activities]), StreamModel.stream_type.in_(_STREAMS))
    ):
        fingerprints.setdefault(str(activity_id), []).append((kind, str(stream_id), int(size or 0)))

    found: dict[str, dict[str, int]] = {}
    for activity in activities:
        key = str(activity.id)
        parts = fingerprints.get(key)
        if not parts:
            continue
        fingerprint = tuple(sorted(parts))
        with _lock:
            cached = _cache.get(key)
        if cached is not None and cached[0] == fingerprint:
            found[key] = cached[1]
            continue
        efforts = _efforts(db, key, activity.sport_type)
        with _lock:
            _cache[key] = (fingerprint, efforts)
            _cache.move_to_end(key)
            while len(_cache) > _MAX_ENTRIES:
                _cache.popitem(last=False)
        found[key] = efforts
    return found


def year_best_efforts(db: Session, athlete_profile_id: UUID, *, year: int, today: date) -> list[YearBest]:
    from opencoach.database.models import Activity as ActivityModel

    activities = db.scalars(
        select(ActivityModel)
        .where(
            ActivityModel.athlete_profile_id == athlete_profile_id,
            ActivityModel.start_at >= datetime(year, 1, 1),
            ActivityModel.start_at < datetime(year + 1, 1, 1),
        )
        .order_by(ActivityModel.start_at)
    ).all()
    running = [item for item in deduplicate_activities(activities) if is_running_sport(item.sport_type)]
    if not running:
        return []

    efforts_by_id = activity_efforts(db, running)
    best: dict[str, tuple[int, ActivityModel]] = {}
    monthly_best: dict[str, dict[int, int]] = {}
    for activity in running:
        efforts = efforts_by_id.get(str(activity.id))
        if efforts is None:
            continue
        month = activity.start_at.month
        for label, seconds in efforts.items():
            if label not in best or seconds < best[label][0]:
                best[label] = (seconds, activity)
            months = monthly_best.setdefault(label, {})
            months[month] = min(seconds, months.get(month, seconds))

    last_month = today.month if today.year == year else 12
    results: list[YearBest] = []
    for label in DISTANCES:
        if label not in best:
            continue
        seconds, activity = best[label]
        running_best: int | None = None
        curve: list[int | None] = []
        for month in range(1, last_month + 1):
            value = monthly_best[label].get(month)
            if value is not None and (running_best is None or value < running_best):
                running_best = value
            curve.append(running_best)
        distance = {"1 km": 1000.0, "5 km": 5000.0, "10 km": 10000.0, "Semi": 21097.5, "Marathon": 42195.0}[label]
        results.append(YearBest(
            label=label,
            distance_m=distance,
            duration_seconds=seconds,
            day=activity.start_at.date(),
            activity_id=str(activity.id),
            provider=activity.provider,
            provider_activity_id=activity.provider_activity_id,
            monthly=tuple(curve),
        ))
    return results
