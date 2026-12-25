"""Envoi du bilan du mois (une fois par mois et par athlète).

Envoyé pendant la collecte du matin, du 1er au 3 du mois, au cas où la
collecte du 1er aurait échoué. Une notification « Bilan de … » déjà
envoyée ce mois-ci bloque tout nouvel envoi.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import date, datetime, time
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from opencoach.coaching.monthly_summary import (
    MONTHLY_TITLE_PREFIXES,
    FinishedRace,
    MonthRunning,
    build_monthly_summary,
)
from opencoach.services.training_trends import (
    RUNNING_SPORT_TYPES,
    deduplicate_activities,
)

# Jours du mois où l'envoi est tenté.
SEND_DAYS = (1, 2, 3)


def _month_bounds(year: int, month: int) -> tuple[date, date]:
    start = date(year, month, 1)
    end = date(year + (month == 12), month % 12 + 1, 1)
    return start, end


def _previous(year: int, month: int) -> tuple[int, int]:
    return (year - 1, 12) if month == 1 else (year, month - 1)


def _activities(db: Session, athlete_profile_id: UUID, start: date, end: date):
    from opencoach.database.models import Activity

    return deduplicate_activities(
        db.scalars(
            select(Activity).where(
                Activity.athlete_profile_id == athlete_profile_id,
                Activity.start_at >= datetime.combine(start, time.min),
                Activity.start_at < datetime.combine(end, time.min),
            )
        ).all()
    )


def _minutes(activity) -> float:
    return (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60


def _running(activities) -> MonthRunning:
    runs = [item for item in activities if item.sport_type in RUNNING_SPORT_TYPES]
    longest = max(runs, key=lambda item: item.distance_m or 0, default=None)
    return MonthRunning(
        distance_km=sum((item.distance_m or 0) for item in runs) / 1000,
        elevation_gain_m=sum((item.elevation_gain_m or 0) for item in runs),
        minutes=sum(_minutes(item) for item in runs),
        count=len(runs),
        longest_km=(longest.distance_m or 0) / 1000 if longest is not None else None,
        longest_name=longest.name if longest is not None else None,
    )


def monthly_summary_already_sent(db: Session, *, user_id: UUID, today: date) -> bool:
    from opencoach.database.models import Notification

    return (
        db.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                or_(*(Notification.title.startswith(prefix) for prefix in MONTHLY_TITLE_PREFIXES)),
                Notification.created_at >= datetime.combine(today.replace(day=1), time.min),
            )
        )
        is not None
    )


def build_summary_for(db: Session, *, athlete_profile_id: UUID, today: date):
    """Bilan du mois précédant ``today``."""

    from opencoach.database.models.race import Race

    year, month = _previous(today.year, today.month)
    start, end = _month_bounds(year, month)
    before_start, _ = _month_bounds(*_previous(year, month))

    activities = _activities(db, athlete_profile_id, start, end)
    earlier = _activities(db, athlete_profile_id, before_start, start)
    races = db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.status == "completed",
            Race.date >= start,
            Race.date < end,
        )
        .order_by(Race.date)
    ).all()

    summary = build_monthly_summary(
        month=month,
        current=_running(activities),
        previous=_running(earlier),
        races=tuple(
            FinishedRace(name=race.name, time_minutes=race.actual_time_minutes)
            for race in races
        ),
        other_minutes=sum(
            _minutes(item) for item in activities if item.sport_type not in RUNNING_SPORT_TYPES
        ),
    )
    # La notification ouvre le bilan complet du mois dans « Bilan de l'année ».
    return None if summary is None else replace(summary, url=f"/season?year={year}&month={month}")


def send_monthly_summary(
    db: Session,
    *,
    athlete_profile_id: UUID,
    user_id: UUID,
    today: date,
) -> str:
    """Retourne « sent », « already_sent », « not_today » ou « empty »."""

    if today.day not in SEND_DAYS:
        return "not_today"
    from opencoach.services.notification_preferences import notification_enabled

    if not notification_enabled(db, user_id, "monthly_summary"):
        return "disabled"
    if monthly_summary_already_sent(db, user_id=user_id, today=today):
        return "already_sent"
    summary = build_summary_for(db, athlete_profile_id=athlete_profile_id, today=today)
    if summary is None:
        return "empty"

    from opencoach.services.push_notification import PushNotificationService

    report = PushNotificationService(db).send_training_reminder(
        user_id=user_id,
        title=summary.title,
        body=summary.body,
        url=summary.url,
        kind="monthly_summary",
    )
    print(f"[INFO] Bilan du mois : {report.sent} appareil(s).")
    return "sent"
