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

# COROS a regroupé ces bilans dans « queryEvoLab » le 2026-12-17
# (anciens outils queryRecoveryStatus et queryFitnessAssessmentOverview).
EVOLAB_TOOL = "queryEvoLab"
BILANS = (
    (RECOVERY_CATEGORY, {"section": "recovery"}, parse_recovery_status),
    (FITNESS_CATEGORY, {"section": "overview"}, parse_fitness_assessment),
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
    for category, arguments, parse in BILANS:
        parsed = parse(collect_text(client.call_tool(EVOLAB_TOOL, dict(arguments))))
        if parsed is None:
            logger.warning("Bilan COROS %s illisible.", arguments["section"])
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

    client = CorosMcpClient(access_token)
    try:
        refresh_coros_fitness_status(
            db,
            athlete_profile_id,
            client,
            min_age=min_age,
        )
    except Exception:  # noqa: BLE001
        db.rollback()
        (log or logger).exception("Relevé des bilans COROS impossible.")

    # Une seule fois : le passé (VO2max, seuil, charge) que COROS garde.
    from opencoach.services.coros_fitness_history import import_fitness_history_once_safely

    import_fitness_history_once_safely(db, athlete_profile_id, client, log=log)

    # Seuil 1 : aucune source ne le donne, on l'estime s'il manque.
    from opencoach.services.aerobic_threshold import fill_missing_aerobic_threshold_safely

    fill_missing_aerobic_threshold_safely(db, athlete_profile_id)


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


def coros_recovery_status(
    db: Session,
    athlete_profile_id: UUID,
    *,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    """Dernière récupération COROS seule (conseil du jour : rien d'autre à calculer)."""

    moment = now or _utc_now()
    recovery_row = _latest(db, athlete_profile_id, RECOVERY_CATEGORY)
    if recovery_row is None:
        return None
    fetched_at = _fetched_at(recovery_row)
    return {
        "recovery_percent": recovery_row.payload.get("recovery_percent"),
        "level": recovery_row.payload.get("level"),
        "full_recovery_hours": recovery_row.payload.get("full_recovery_hours"),
        "fetched_at": fetched_at.isoformat() if fetched_at else None,
        "stale": fetched_at is None or moment - fetched_at > RECOVERY_STALE_AFTER,
    }


def coros_fitness_status(
    db: Session,
    athlete_profile_id: UUID,
    *,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Derniers bilans COROS, avec l'évolution de la VO2max sur 90 jours."""

    moment = now or _utc_now()
    recovery = coros_recovery_status(db, athlete_profile_id, now=moment)
    fitness_row = _latest(db, athlete_profile_id, FITNESS_CATEGORY)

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
            "pace_zones": _pace_zones(
                db,
                athlete_profile_id,
                fitness_row.payload.get("threshold_pace_seconds_per_km"),
                moment,
            ),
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


# Fenêtre du temps passé par zone d'allure.
PACE_ZONE_WINDOW = timedelta(days=28)


def _pace_zones(
    db: Session,
    athlete_profile_id: UUID,
    threshold: object,
    moment: datetime,
) -> list[dict[str, Any]]:
    """Zones endurance / seuil / vitesse / sprint et temps passé sur 4 semaines."""

    from opencoach.database.models import Activity, ActivityStream
    from opencoach.services.training_trends import RUNNING_SPORT_TYPES, deduplicate_activities
    from opencoach.training.running_pace_zones import pace_zones, seconds_in_zones

    if not isinstance(threshold, (int, float)) or threshold <= 0:
        return []
    zones = pace_zones(int(threshold))
    since = (moment - PACE_ZONE_WINDOW).astimezone(timezone.utc).replace(tzinfo=None)
    activities = [
        activity
        for activity in deduplicate_activities(
            db.scalars(
                select(Activity).where(
                    Activity.athlete_profile_id == athlete_profile_id,
                    Activity.start_at >= since,
                )
            ).all()
        )
        if activity.sport_type in RUNNING_SPORT_TYPES
    ]
    streams: dict[Any, dict[str, list]] = {}
    if activities:
        for stream in db.scalars(
            select(ActivityStream).where(
                ActivityStream.activity_id.in_([activity.id for activity in activities]),
                ActivityStream.stream_type.in_(("time", "velocity_smooth")),
            )
        ).all():
            streams.setdefault(stream.activity_id, {})[stream.stream_type] = list(stream.data or [])

    samples, fallbacks = [], []
    running_seconds = 0.0
    for activity in activities:
        seconds = float(activity.moving_time_seconds or activity.elapsed_time_seconds or 0)
        running_seconds += seconds
        detail = streams.get(activity.id, {})
        if detail.get("time") and detail.get("velocity_smooth"):
            samples.append((detail["time"], detail["velocity_smooth"]))
        elif activity.average_speed_mps:
            fallbacks.append((activity.average_speed_mps, seconds))
    totals = seconds_in_zones(zones, samples, fallbacks)
    return [
        {
            "key": zone.key,
            "label": zone.label,
            "fastest_seconds_per_km": zone.fastest_seconds_per_km,
            "slowest_seconds_per_km": zone.slowest_seconds_per_km,
            "seconds_28_days": round(totals[zone.key]),
            "share_28_days": round(totals[zone.key] / running_seconds, 3) if running_seconds else 0.0,
        }
        for zone in zones
    ]
