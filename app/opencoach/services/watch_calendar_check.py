"""Relit le calendrier de la montre et prévient l'athlète d'un désaccord.

Appelé chaque soir après l'envoi de la veille. Lecture seule chez COROS
(`queryTrainingSchedule`) : rien n'y est créé, déplacé ni supprimé.
Un même ensemble d'écarts n'est signalé qu'une fois.
"""

from __future__ import annotations

import hashlib
import json
import logging
from datetime import date, datetime, timedelta, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.watch_calendar import HORIZON_DAYS, SentSession, WatchGap, compare
from opencoach.database.models import AthleteProfile, IntegrationConnection, TrainingSession
from opencoach.integrations.coros.schedule import parse_training_schedule

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
logger = logging.getLogger("opencoach.watch_calendar")

STATE_KEY = "watch_calendar_check"


def _connection(db: Session, athlete_profile_id: UUID) -> IntegrationConnection | None:
    connection = db.scalar(select(IntegrationConnection).where(
        IntegrationConnection.athlete_profile_id == athlete_profile_id,
        IntegrationConnection.provider == "coros",
    ))
    return connection if connection is not None and connection.enabled else None


def _client(db: Session, connection: IntegrationConnection):
    from opencoach.api import coros as coros_api
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.integrations.coros.tokens import refresh_secret_if_needed

    cipher = coros_api._cipher()
    secret = coros_api._read_secret(connection, cipher)
    if secret.get("status") != "connected":
        return None
    refreshed = refresh_secret_if_needed(secret, coros_api._oauth(), now=datetime.now(timezone.utc).timestamp())
    if refreshed != secret:
        coros_api._save_secret(connection, cipher, refreshed)
        db.commit()
    return CorosMcpClient(refreshed["access_token"])


def _sessions(db: Session, athlete_profile_id: UUID, today: date) -> list[SentSession]:
    rows = db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.date >= today - timedelta(days=14),
        TrainingSession.date <= today + timedelta(days=HORIZON_DAYS + 14),
    )).all()
    return [
        SentSession(
            day=row.date,
            title=row.title or "",
            status=row.status,
            minutes=row.duration_minutes,
            workout_id=row.coros_workout_id,
            sync_status=row.coros_sync_status,
        )
        for row in rows
    ]


def check_watch_calendar(db: Session, athlete_profile_id: UUID, *, today: date | None = None, client=None) -> list[WatchGap] | None:
    """Écarts entre la montre et le plan ; None si COROS n'est pas relié ou illisible."""

    connection = _connection(db, athlete_profile_id)
    if connection is None:
        return None
    today = today or datetime.now(ATHLETE_TIMEZONE).date()
    client = client or _client(db, connection)
    if client is None:
        return None
    result = client.call_tool("queryTrainingSchedule", {
        "startDate": today.strftime("%Y%m%d"),
        "endDate": (today + timedelta(days=HORIZON_DAYS)).strftime("%Y%m%d"),
    })
    return compare(parse_training_schedule(result), _sessions(db, athlete_profile_id, today), today)


def notify_watch_gaps(db: Session, athlete_profile_id: UUID, gaps: list[WatchGap]) -> bool:
    """Prévient l'athlète une fois par ensemble d'écarts ; oublie quand tout est réglé."""

    connection = _connection(db, athlete_profile_id)
    if connection is None:
        return False
    config = dict(connection.config or {})
    fingerprint = hashlib.sha256(json.dumps([gap.text for gap in gaps]).encode()).hexdigest()[:16] if gaps else None
    if config.get(STATE_KEY) == fingerprint:
        return False
    config[STATE_KEY] = fingerprint
    connection.config = config
    db.commit()
    if not gaps:
        return False
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None or profile.user_id is None:
        return False
    from opencoach.services.push_notification import PushNotificationService

    first = gaps[0].text
    more = len(gaps) - 1
    body = first if not more else f"{first} Et {more} autre{'s' if more > 1 else ''} écart{'s' if more > 1 else ''} : voir le Plan."
    PushNotificationService(db).send_training_reminder(
        user_id=profile.user_id,
        title="Ta montre n'est pas à jour",
        body=body,
        url="/training",
        kind="sync_errors",
        category="system",
    )
    return True


def check_and_notify_safely(db: Session, athlete_profile_id: UUID) -> list[WatchGap] | None:
    """Pour les tâches planifiées : une panne de COROS ne bloque jamais le reste."""

    try:
        gaps = check_watch_calendar(db, athlete_profile_id)
        if gaps is not None:
            notify_watch_gaps(db, athlete_profile_id, gaps)
        return gaps
    except Exception:  # noqa: BLE001 - lecture facultative
        db.rollback()
        logger.warning("Calendrier COROS illisible : vérification de la montre reportée.")
        return None
