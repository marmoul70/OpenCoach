"""Lien d'abonnement à l'agenda des courses : création, lecture, flux."""

from __future__ import annotations

import hashlib
import secrets
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import CalendarFeed
from opencoach.database.models.race import Race
from opencoach.planning.race_calendar import CalendarRace, build_race_calendar
from opencoach.security import SecretCipher, SecretCipherError
from opencoach.services.effort_history import race_minutes_estimator

FEED_PATH = "/api/calendar/feed/"
# Courses passées gardées dans l'agenda.
_HISTORY_DAYS = 365
_SHOWN_STATUSES = ("planned", "completed", "abandoned")


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def feed_path(token: str) -> str:
    return f"{FEED_PATH}{token}.ics"


def current_feed_path(db: Session, *, athlete_profile_id: UUID) -> str | None:
    """Chemin du flux existant, ou None (aucun lien, ou clé changée)."""

    feed = db.scalar(select(CalendarFeed).where(CalendarFeed.athlete_profile_id == athlete_profile_id))
    if feed is None:
        return None
    try:
        return feed_path(SecretCipher.from_env().decrypt(feed.token_encrypted))
    except SecretCipherError:
        return None


def create_feed(db: Session, *, athlete_profile_id: UUID) -> str:
    """Nouveau lien ; l'ancien cesse de fonctionner."""

    token = secrets.token_urlsafe(32)
    encrypted = SecretCipher.from_env().encrypt(token)
    feed = db.scalar(select(CalendarFeed).where(CalendarFeed.athlete_profile_id == athlete_profile_id))
    if feed is None:
        feed = CalendarFeed(athlete_profile_id=athlete_profile_id, token_hash=_hash(token), token_encrypted=encrypted)
        db.add(feed)
    else:
        feed.token_hash = _hash(token)
        feed.token_encrypted = encrypted
        feed.created_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    return feed_path(token)


def delete_feed(db: Session, *, athlete_profile_id: UUID) -> None:
    feed = db.scalar(select(CalendarFeed).where(CalendarFeed.athlete_profile_id == athlete_profile_id))
    if feed is not None:
        db.delete(feed)
        db.commit()


def calendar_for_token(db: Session, token: str, *, today: date | None = None) -> str | None:
    """Document iCalendar des courses, ou None si le jeton est inconnu."""

    if not token or len(token) > 128:
        return None
    feed = db.scalar(select(CalendarFeed).where(CalendarFeed.token_hash == _hash(token)))
    if feed is None:
        return None
    since = (today or date.today()) - timedelta(days=_HISTORY_DAYS)
    races = db.scalars(
        select(Race).where(
            Race.athlete_profile_id == feed.athlete_profile_id,
            Race.status.in_(_SHOWN_STATUSES),
            Race.date >= since,
        )
    ).all()
    expected = race_minutes_estimator(
        db, athlete_profile_id=feed.athlete_profile_id, today=today or date.today()
    )
    return build_race_calendar(
        [
            CalendarRace(
                id=str(race.id),
                name=race.name,
                date=race.date,
                location=race.location or "",
                priority=str(race.priority),
                status=str(race.status),
                distance_km=race.distance_km,
                elevation_gain_m=race.elevation_gain_m,
                target_time_minutes=race.target_time_minutes,
                actual_time_minutes=race.actual_time_minutes,
                start_time=race.start_time,
                expected_minutes=race.target_time_minutes or expected(race),
            )
            for race in races
        ],
        now=datetime.now(timezone.utc),
    )
