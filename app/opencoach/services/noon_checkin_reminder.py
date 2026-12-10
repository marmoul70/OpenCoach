"""Rappel de midi quand le ressenti du jour n'est pas renseigné.

Envoyé une fois par jour, entre 12 h et 13 h (heure de Paris), à chaque
athlète qui n'a pas encore rempli son check-in du jour. L'athlète peut le
couper dans Réglages → Notifications (type ``checkin_noon``).

Lancé par la tâche planifiée qui tourne toutes les 15 minutes
(``commands/sync_coros.py``) : la première exécution après midi l'envoie,
les suivantes voient qu'il est déjà parti.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from datetime import datetime, time, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
NOON_CHECKIN_KIND = "checkin_noon"
NOON_CHECKIN_TITLE = "Ton ressenti du jour"
NOON_CHECKIN_BODY = (
    "Tu n'as pas encore dit comment tu te sens aujourd'hui. "
    "Quelques secondes suffisent : le coach ajuste la suite si besoin."
)
NOON_CHECKIN_URL = "/feeling"
_WINDOW_START = time(12, 0)
_WINDOW_END = time(13, 0)


def in_noon_window(local_now: datetime) -> bool:
    return _WINDOW_START <= local_now.time() < _WINDOW_END


def send_noon_checkin_reminders(
    db: Session,
    *,
    now: datetime | None = None,
) -> int:
    """Envoie le rappel aux athlètes concernés ; renvoie le nombre d'envois."""

    from opencoach.database.models import AthleteProfile, Notification
    from opencoach.database.models.daily_checkin import DailyCheckIn
    from opencoach.services.notification_preferences import (
        notification_enabled,
    )
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not in_noon_window(local_now):
        return 0
    today = local_now.date()
    # Début de la journée locale, en UTC naïf comme les horodatages en base.
    day_start = (
        datetime.combine(today, time(0, 0), tzinfo=ATHLETE_TIMEZONE)
        .astimezone(timezone.utc)
        .replace(tzinfo=None)
    )

    sent = 0
    profiles = db.execute(
        select(AthleteProfile.id, AthleteProfile.user_id).where(
            AthleteProfile.user_id.is_not(None)
        )
    ).all()
    for profile_id, user_id in profiles:
        if not notification_enabled(db, user_id, NOON_CHECKIN_KIND):
            continue
        has_checkin = db.scalar(
            select(DailyCheckIn.id).where(
                DailyCheckIn.athlete_profile_id == profile_id,
                DailyCheckIn.date == today,
            )
        )
        if has_checkin is not None:
            continue
        already_sent = db.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                Notification.title == NOON_CHECKIN_TITLE,
                Notification.created_at >= day_start,
            )
        )
        if already_sent is not None:
            continue
        PushNotificationService(db).send_training_reminder(
            user_id=user_id,
            title=NOON_CHECKIN_TITLE,
            body=NOON_CHECKIN_BODY,
            url=NOON_CHECKIN_URL,
            kind=NOON_CHECKIN_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_noon_checkin_reminders_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_noon_checkin_reminders(db)
        if sent:
            print(f"[INFO] Rappel de ressenti de midi envoyé ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Rappel de ressenti de midi impossible : {exc}")
