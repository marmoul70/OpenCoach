"""Fiche COROS brute d'une sortie synchronisée."""

from __future__ import annotations

from datetime import timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import CorosDailyData


def coros_activity_record(db: Session, athlete_profile_id: UUID, activity) -> dict | None:
    """Fiche COROS de la sortie (résumé texte de la montre), si synchronisée."""
    if activity.provider != "coros":
        return None
    activity_date = activity.start_at.date()
    snapshots = db.scalars(
        select(CorosDailyData).where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == "activities",
            CorosDailyData.metric_date >= activity_date - timedelta(days=1),
            CorosDailyData.metric_date <= activity_date + timedelta(days=1),
        )
    ).all()
    for snapshot in snapshots:
        payload = snapshot.payload if isinstance(snapshot.payload, dict) else {}
        records = payload.get("activities")
        if not isinstance(records, list):
            records = [payload] if payload else []
        for record in records:
            if not isinstance(record, dict):
                continue
            label_id = record.get("labelId") or record.get("label_id")
            if str(label_id) == activity.provider_activity_id:
                return record
    return None
