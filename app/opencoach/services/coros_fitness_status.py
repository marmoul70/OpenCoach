"""Bilans COROS : récupération du moment et forme (VO2max, seuil, prédictions).

Relevés pendant les synchros et conservés un par jour dans
``coros_daily_data`` (catégories ``recovery_status`` et
``fitness_assessment``), ce qui garde l'historique de la VO2max.
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import CorosDailyData
from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE
from opencoach.integrations.coros.fitness_status import (
    collect_text,
    parse_fitness_assessment,
    parse_recovery_status,
)

logger = logging.getLogger(__name__)

RECOVERY_CATEGORY = "recovery_status"
FITNESS_CATEGORY = "fitness_assessment"

BILANS = (
    (RECOVERY_CATEGORY, "queryRecoveryStatus", parse_recovery_status),
    (FITNESS_CATEGORY, "queryFitnessAssessmentOverview", parse_fitness_assessment),
)

# Synchro légère (toutes les 15 min) : un relevé par heure suffit.
LIGHT_SYNC_MIN_AGE = timedelta(hours=1)

# Au-delà, le pourcentage de récupération n'est plus affiché comme actuel.
RECOVERY_STALE_AFTER = timedelta(hours=12)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _latest(db: Session, athlete_profile_id: UUID, category: str) -> CorosDailyData | None:
    return db.scalar(
        select(CorosDailyData)
        .where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == category,
        )
        .order_by(CorosDailyData.metric_date.desc())
        .limit(1)
    )


def _fetched_at(row: CorosDailyData | None) -> datetime | None:
    raw = (row.payload or {}).get("fetched_at") if row is not None else None
    if not isinstance(raw, str):
        return None
    try:
        value = datetime.fromisoformat(raw)
    except ValueError:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def refresh_coros_fitness_status(
    db: Session,
    athlete_profile_id: UUID,
    client: Any,
    *,
    now: datetime | None = None,
    min_age: timedelta | None = None,
) -> int:
    """Relève les bilans COROS ; retourne le nombre de bilans enregistrés."""

    moment = now or _utc_now()
    if min_age is not None:
        last = _fetched_at(_latest(db, athlete_profile_id, RECOVERY_CATEGORY))
        if last is not None and moment - last < min_age:
            return 0

    today = moment.astimezone(ATHLETE_TIMEZONE).date()
    saved = 0
    for category, tool, parse in BILANS:
        parsed = parse(collect_text(client.call_tool(tool, {})))
        if parsed is None:
            logger.warning("Bilan COROS %s illisible.", tool)
            continue
        payload = {**parsed, "fetched_at": moment.isoformat()}
        row = db.scalar(select(CorosDailyData).where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.metric_date == today,
            CorosDailyData.category == category,
        ))
        if row is None:
            db.add(CorosDailyData(
                athlete_profile_id=athlete_profile_id,
                metric_date=today,
                category=category,
                payload=payload,
            ))
        else:
            row.payload = payload
            row.imported_at = moment
        saved += 1
    db.commit()
    return saved


def refresh_fitness_status_safely(
    db: Session,
    athlete_profile_id: UUID,
    access_token: str,
    *,
    min_age: timedelta | None = None,
    log: logging.Logger | None = None,
) -> None:
    """Variante appelée en fin de synchro : n'échoue jamais."""

    from opencoach.integrations.coros.client import CorosMcpClient

    try:
        refresh_coros_fitness_status(
            db,
            athlete_profile_id,
            CorosMcpClient(access_token),
            min_age=min_age,
        )
    except Exception:  # noqa: BLE001
        db.rollback()
        (log or logger).exception("Relevé des bilans COROS impossible.")


def fresh_recovery_percent(
    db: Session,
    athlete_profile_id: UUID,
    day: date,
    *,
    now: datetime | None = None,
) -> float | None:
    """Récupération COROS du jour demandé, si le relevé a moins de 12 h.

    Utilisée par le score de forme : un relevé ancien ou d'un autre jour
    ne doit pas décider de la séance du jour.
    """

    row = db.scalar(
        select(CorosDailyData).where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == RECOVERY_CATEGORY,
            CorosDailyData.metric_date == day,
        )
    )
    if row is None:
        return None

    fetched_at = _fetched_at(row)
    if fetched_at is None or (now or _utc_now()) - fetched_at > RECOVERY_STALE_AFTER:
        return None

    percent = (row.payload or {}).get("recovery_percent")
    return float(percent) if isinstance(percent, (int, float)) else None


def coros_fitness_status(
    db: Session,
    athlete_profile_id: UUID,
    *,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Derniers bilans COROS, avec l'évolution de la VO2max sur 90 jours."""

    moment = now or _utc_now()
    recovery_row = _latest(db, athlete_profile_id, RECOVERY_CATEGORY)
    fitness_row = _latest(db, athlete_profile_id, FITNESS_CATEGORY)

    recovery = None
    if recovery_row is not None:
        fetched_at = _fetched_at(recovery_row)
        recovery = {
            "recovery_percent": recovery_row.payload.get("recovery_percent"),
            "level": recovery_row.payload.get("level"),
            "full_recovery_hours": recovery_row.payload.get("full_recovery_hours"),
            "fetched_at": fetched_at.isoformat() if fetched_at else None,
            "stale": fetched_at is None or moment - fetched_at > RECOVERY_STALE_AFTER,
        }

    fitness = None
    if fitness_row is not None:
        fetched_at = _fetched_at(fitness_row)
        fitness = {
            "vo2max": fitness_row.payload.get("vo2max"),
            "running_level": fitness_row.payload.get("running_level"),
            "threshold_pace_seconds_per_km": fitness_row.payload.get(
                "threshold_pace_seconds_per_km"
            ),
            "predictions": fitness_row.payload.get("predictions") or {},
            "fetched_at": fetched_at.isoformat() if fetched_at else None,
            "vo2max_change_90_days": _vo2max_change(db, athlete_profile_id, fitness_row),
        }

    return {"recovery": recovery, "fitness": fitness}


def _vo2max_change(
    db: Session,
    athlete_profile_id: UUID,
    latest: CorosDailyData,
) -> int | None:
    current = latest.payload.get("vo2max")
    oldest = db.scalar(
        select(CorosDailyData)
        .where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == FITNESS_CATEGORY,
            CorosDailyData.metric_date >= latest.metric_date - timedelta(days=90),
            CorosDailyData.metric_date < latest.metric_date,
        )
        .order_by(CorosDailyData.metric_date)
        .limit(1)
    )
    previous = oldest.payload.get("vo2max") if oldest is not None else None
    if not isinstance(current, int) or not isinstance(previous, int):
        return None
    return current - previous
