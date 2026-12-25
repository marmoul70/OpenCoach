"""Notification « Joyeux anniversaire » le jour de l'anniversaire.

Envoyée une fois, le jour même (heure de Paris), à partir de 9 h, aux athlètes
dont la date de naissance est renseignée dans le profil perso. Né un 29 février :
le 28 février les années non bissextiles. L'athlète peut la couper dans
Réglages → Notifications (type ``birthday``).

Portée par la tâche planifiée des 15 minutes (``commands/sync_coros.py``) : la
première exécution après 9 h l'envoie, les suivantes voient qu'elle est partie.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import calendar
from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
BIRTHDAY_KIND = "birthday"
BIRTHDAY_TITLE = "Joyeux anniversaire !"
BIRTHDAY_URL = "/profile"
_WINDOW_START = time(9, 0)
_WINDOW_END = time(21, 0)


def is_birthday(birth_date: date, today: date) -> bool:
    """Vrai le jour anniversaire ; un 29 février se fête le 28 hors année bissextile."""

    if (birth_date.month, birth_date.day) == (today.month, today.day):
        return True
    return (
        birth_date.month == 2
        and birth_date.day == 29
        and not calendar.isleap(today.year)
        and (today.month, today.day) == (2, 28)
    )


def birthday_body(first_name: str, birth_date: date, today: date) -> str:
    age = today.year - birth_date.year
    name = first_name.strip()
    greeting = f"Bon anniversaire {name} !" if name else "Bon anniversaire !"
    years = f" {age} ans aujourd'hui." if 0 < age < 120 else ""
    return (
        f"{greeting}{years} Toute l'équipe d'OpenCoach te souhaite une belle "
        "journée et une année pleine de kilomètres heureux."
    )


def send_birthday_wishes(db: Session, *, now: datetime | None = None) -> int:
    """Envoie les vœux du jour ; renvoie le nombre d'envois."""

    from opencoach.database.models import AthleteProfile, Notification
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    today = local_now.date()
    day_start = (
        datetime.combine(today, time(0, 0), tzinfo=ATHLETE_TIMEZONE)
        .astimezone(timezone.utc)
        .replace(tzinfo=None)
    )

    sent = 0
    rows = db.execute(
        select(AthleteProfile.user_id, AthleteProfile.first_name, AthleteProfile.birth_date).where(
            AthleteProfile.user_id.is_not(None),
            AthleteProfile.birth_date.is_not(None),
        )
    ).all()
    for user_id, first_name, birth_date in rows:
        if not is_birthday(birth_date, today):
            continue
        if not notification_enabled(db, user_id, BIRTHDAY_KIND):
            continue
        already_sent = db.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                Notification.title == BIRTHDAY_TITLE,
                Notification.created_at >= day_start,
            )
        )
        if already_sent is not None:
            continue
        PushNotificationService(db).send_training_reminder(
            user_id=user_id,
            title=BIRTHDAY_TITLE,
            body=birthday_body(first_name or "", birth_date, today),
            url=BIRTHDAY_URL,
            kind=BIRTHDAY_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_holiday_wishes(db: Session, *, now: datetime | None = None) -> int:
    """Vœux de Noël et du Nouvel An, une fois le jour même, avec le type ``birthday``."""

    from opencoach.database.models import AthleteProfile, Notification
    from opencoach.planning.holidays import holiday_wish
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    today = local_now.date()
    if holiday_wish(today) is None:
        return 0
    day_start = (
        datetime.combine(today, time(0, 0), tzinfo=ATHLETE_TIMEZONE)
        .astimezone(timezone.utc)
        .replace(tzinfo=None)
    )
    sent = 0
    rows = db.execute(
        select(AthleteProfile.user_id, AthleteProfile.first_name).where(AthleteProfile.user_id.is_not(None))
    ).all()
    for user_id, first_name in rows:
        title, body = holiday_wish(today, first_name or "")
        if not notification_enabled(db, user_id, BIRTHDAY_KIND):
            continue
        already_sent = db.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                Notification.title == title,
                Notification.created_at >= day_start,
            )
        )
        if already_sent is not None:
            continue
        PushNotificationService(db).send_training_reminder(
            user_id=user_id, title=title, body=body, url="/", kind=BIRTHDAY_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_birthday_wishes_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_birthday_wishes(db)
        if sent:
            print(f"[INFO] Vœux d'anniversaire envoyés ({sent}).")
        sent = send_holiday_wishes(db)
        if sent:
            print(f"[INFO] Vœux de fête envoyés ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Vœux d'anniversaire impossibles : {exc}")
