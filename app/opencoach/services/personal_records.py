"""Records personnels d'une sortie, et leur notification.

Sur la page d'une sortie : ``activity_records`` compare ses meilleurs temps à ceux de
toutes les sorties à pied d'avant (sans doublon entre fournisseurs). Les temps de chaque
sortie sont gardés en mémoire (``best_efforts.activity_efforts``).

Notification type ``records`` (« Records »), portée par la tâche des 15 minutes,
7 h–22 h (Paris) : sorties à pied des 3 derniers jours, une seule fois par sortie
(``activities.records_checked_at``). Une sortie sans flux attend son détail, au plus 3 jours.
"""

from __future__ import annotations

from datetime import datetime, time, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.services.best_efforts import activity_efforts
from opencoach.services.pps import ATHLETE_TIMEZONE
from opencoach.training.activity_segments import is_running_sport
from opencoach.training.personal_records import PastRun, PersonalRecord, find_records, record_line

RECORDS_KIND = "records"
RECENT_DAYS = 3
# Une même sortie reçue de deux fournisseurs : écartée autour du départ.
_TWIN_WINDOW = timedelta(minutes=10)
_WINDOW_START = time(7, 0)
_WINDOW_END = time(22, 0)


def _running(db: Session, athlete_profile_id: UUID) -> list:
    from opencoach.database.models import Activity

    rows = db.scalars(
        select(Activity).where(Activity.athlete_profile_id == athlete_profile_id).order_by(Activity.start_at)
    ).all()
    return [item for item in deduplicate_activities(rows) if is_running_sport(item.sport_type)]


def _records_for(db: Session, activity, running: list) -> list[PersonalRecord]:
    earlier = [item for item in running if item.start_at < activity.start_at - _TWIN_WINDOW]
    efforts = activity_efforts(db, [*earlier, activity])
    own = efforts.get(str(activity.id))
    if own is None:
        return []
    past = [
        PastRun(year=item.start_at.year, distance_m=float(item.distance_m or 0), efforts=efforts.get(str(item.id), {}))
        for item in earlier
    ]
    return find_records(year=activity.start_at.year, distance_m=activity.distance_m, efforts=own, earlier=past)


def activity_records(db: Session, athlete_profile_id: UUID, activity) -> list[dict]:
    if not is_running_sport(activity.sport_type):
        return []
    return [
        {"kind": item.kind, "label": item.label, "title": item.title, "text": record_line(item)}
        for item in _records_for(db, activity, _running(db, athlete_profile_id))
    ]


def _has_streams(db: Session, activity_id: UUID) -> bool:
    from opencoach.database.models import ActivityStream

    return db.scalar(
        select(ActivityStream.id).where(ActivityStream.activity_id == activity_id, ActivityStream.stream_type == "distance").limit(1)
    ) is not None


def send_record_notifications(db: Session, *, now: datetime | None = None) -> int:
    from opencoach.database.models import Activity, AthleteProfile
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    if not _WINDOW_START <= current.astimezone(ATHLETE_TIMEZONE).time() < _WINDOW_END:
        return 0
    moment = current.replace(tzinfo=None)
    since = moment - timedelta(days=RECENT_DAYS)
    profiles = db.execute(
        select(Activity.athlete_profile_id, AthleteProfile.user_id)
        .join(AthleteProfile, AthleteProfile.id == Activity.athlete_profile_id)
        .where(Activity.records_checked_at.is_(None), Activity.start_at >= since, AthleteProfile.user_id.is_not(None))
        .distinct()
    ).all()
    sent = 0
    for profile_id, user_id in profiles:
        running = _running(db, profile_id)
        primary = {item.id for item in running}
        unchecked = db.scalars(
            select(Activity).where(
                Activity.athlete_profile_id == profile_id,
                Activity.records_checked_at.is_(None),
                Activity.start_at >= since,
            ).order_by(Activity.start_at)
        ).all()
        for activity in unchecked:
            if activity.id not in primary:
                # Autre sport, ou doublon d'une sortie déjà connue.
                activity.records_checked_at = moment
                continue
            if not _has_streams(db, activity.id) and activity.start_at > since + timedelta(hours=1):
                continue  # Le détail de la montre peut encore arriver.
            records = _records_for(db, activity, running)
            activity.records_checked_at = moment
            db.commit()
            if not records or not notification_enabled(db, user_id, RECORDS_KIND):
                continue
            title = records[0].title if len(records) == 1 else f"{len(records)} records sur ta sortie"
            body = " ".join(record_line(item) for item in records[:3])
            PushNotificationService(db).send_training_reminder(
                user_id=user_id, title=title, body=body,
                url=f"/activities/{activity.provider}/{activity.provider_activity_id}", kind=RECORDS_KIND,
            )
            db.commit()
            sent += 1
        db.commit()
    return sent


def send_record_notifications_safely(db: Session) -> None:
    try:
        sent = send_record_notifications(db)
        if sent:
            print(f"[INFO] Records annoncés ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Records impossibles à annoncer : {exc}")
