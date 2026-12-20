"""Relevés de FC de récupération gardés avec les sorties COROS."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.recovery_heart_rate import (
    USUAL_DAYS,
    RecoveryReading,
    RecoverySummary,
    summarize_recovery,
)
from opencoach.database.models import CorosDailyData
from opencoach.integrations.coros.recovery_heart_rate import RECOVERY_KEY


def load_recovery_readings(
    db: Session, athlete_profile_id: UUID, *, today: date, days: int = USUAL_DAYS + 30
) -> list[RecoveryReading]:
    rows = db.scalars(
        select(CorosDailyData)
        .where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == "activities",
            CorosDailyData.metric_date > today - timedelta(days=days),
            CorosDailyData.metric_date <= today,
        )
        .order_by(CorosDailyData.metric_date)
    ).all()
    readings = []
    for row in rows:
        payload = row.payload if isinstance(row.payload, dict) else {}
        items = payload.get("activities") if isinstance(payload.get("activities"), list) else [payload]
        for item in items:
            value = item.get(RECOVERY_KEY) if isinstance(item, dict) else None
            if not isinstance(value, dict):
                continue
            start, two_min = value.get("start_bpm"), value.get("two_min_bpm")
            if isinstance(start, int) and isinstance(two_min, int):
                one_min = value.get("one_min_bpm")
                readings.append(
                    RecoveryReading(
                        day=row.metric_date,
                        start_bpm=start,
                        two_min_bpm=two_min,
                        one_min_bpm=one_min if isinstance(one_min, int) else None,
                    )
                )
    return readings


def load_recovery_summary(
    db: Session, athlete_profile_id: UUID, *, today: date
) -> RecoverySummary | None:
    try:
        return summarize_recovery(load_recovery_readings(db, athlete_profile_id, today=today), today=today)
    except Exception:  # noqa: BLE001 - un conseil en moins, jamais une page en erreur
        db.rollback()
        return None
