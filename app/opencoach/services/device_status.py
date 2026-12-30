"""Récupération et VO2max de la montre, quel que soit son fabricant.

OpenCoach centralise les données : COROS les donne par son propre
connecteur (bilans EvoLab), les autres montres (Garmin, Suunto, Polar…)
ou bagues (Oura, Whoop) les transmettent par Intervals.icu dans le relevé
quotidien (``readiness``, ``vo2max``). Le coach lit **ici**, jamais
directement une table d'un fournisseur.
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import WellnessDaily
from opencoach.services.coros_fitness_status import (
    coros_fitness_status,
    coros_recovery_status,
    fresh_recovery_percent,
)

DEVICE_LABEL = "de ta montre"


def _wellness_value(db: Session, athlete_profile_id: UUID, field: str, *, on: date | None = None):
    """Dernière valeur d'un relevé quotidien centralisé (hors COROS, lu à part)."""

    column = getattr(WellnessDaily, field)
    query = select(WellnessDaily).where(
        WellnessDaily.athlete_profile_id == athlete_profile_id,
        WellnessDaily.provider != "coros",
        column.is_not(None),
    )
    if on is not None:
        query = query.where(WellnessDaily.date == on)
    row = db.scalar(query.order_by(WellnessDaily.date.desc()).limit(1))
    return row


def recovery_reading(db: Session, athlete_profile_id: UUID, day: date):
    """Récupération du jour pour le score de forme (``RecoveryReading``) ou ``None``."""

    reading = fresh_recovery_percent(db, athlete_profile_id, day)
    if reading is not None:
        return reading
    row = _wellness_value(db, athlete_profile_id, "readiness_percent", on=day)
    if row is None:
        return None
    from opencoach.readiness.models import RecoveryReading

    return RecoveryReading(percent=float(row.readiness_percent), source=DEVICE_LABEL)


def recovery_status(db: Session, athlete_profile_id: UUID, *, today: date | None = None) -> dict[str, Any] | None:
    """Dernière récupération connue, avec sa source (``COROS`` ou ta montre)."""

    status = coros_recovery_status(db, athlete_profile_id)
    if status is not None and not status.get("stale"):
        return {**status, "source": "COROS"}
    day = today or date.today()
    row = _wellness_value(db, athlete_profile_id, "readiness_percent")
    if row is None:
        return {**status, "source": "COROS"} if status is not None else None
    stamp = row.provider_updated_at or row.updated_at
    if stamp is not None and stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    return {
        "recovery_percent": round(float(row.readiness_percent)),
        "level": None,
        "full_recovery_hours": None,
        "fetched_at": stamp.isoformat() if isinstance(stamp, datetime) else None,
        "stale": row.date != day,
        "source": DEVICE_LABEL,
    }


def recovery_percent(db: Session, athlete_profile_id: UUID) -> float | None:
    """Récupération récente en %, ou ``None`` (absente ou ancienne)."""

    status = recovery_status(db, athlete_profile_id)
    if not status or status.get("stale") or status.get("recovery_percent") is None:
        return None
    return float(status["recovery_percent"])


def fitness_status(db: Session, athlete_profile_id: UUID) -> dict[str, Any]:
    """Bilans de forme : COROS complet s'il existe, sinon la VO2max centralisée."""

    status = coros_fitness_status(db, athlete_profile_id)
    if status.get("fitness") is None:
        row = _wellness_value(db, athlete_profile_id, "vo2max")
        if row is not None:
            status = {**status, "fitness": {
                "vo2max": round(float(row.vo2max), 1),
                "running_level": None,
                "threshold_pace_seconds_per_km": None,
                "predictions": {},
                "fetched_at": None,
                "vo2max_change_90_days": None,
                "pace_zones": [],
                "source": DEVICE_LABEL,
            }}
    if status.get("recovery") is None or status["recovery"].get("stale"):
        other = recovery_status(db, athlete_profile_id)
        if other is not None and other.get("source") != "COROS":
            status = {**status, "recovery": other}
    return status
