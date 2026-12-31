"""Rappels datés : l'athlète choisit un jour et une heure, OpenCoach le notifie.

Exemple : « Inscriptions ouvertes » le 7 février à 9 h, relié à la course.
La notification part une seule fois, à la première exécution de la tâche des
15 minutes (``commands/sync_coros.py``) qui suit le moment choisi (heure de
Paris), sur les appareils et dans le centre de notifications (type
``reminders``, coupable dans Réglages → Notifications).

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Race, Reminder

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
REMINDER_KIND = "reminders"
DEFAULT_TIME = time(9, 0)
# Rappels passés gardés à l'écran.
PAST_DAYS = 90


class ReminderError(ValueError):
    """Rappel refusé (moment passé, course inconnue…)."""


@dataclass(frozen=True, slots=True)
class ReminderDraft:
    title: str
    remind_on: date
    remind_at: time = DEFAULT_TIME
    note: str | None = None
    race_id: UUID | None = None


def local_now(now: datetime | None = None) -> datetime:
    """Heure de Paris, sans fuseau (comme ``remind_on`` + ``remind_at``)."""

    return (now or datetime.now(timezone.utc)).astimezone(ATHLETE_TIMEZONE).replace(tzinfo=None)


def moment(reminder: Reminder | ReminderDraft) -> datetime:
    return datetime.combine(reminder.remind_on, reminder.remind_at)


def is_due(reminder: Reminder, now_local: datetime) -> bool:
    return reminder.sent_at is None and moment(reminder) <= now_local


def _clean(draft: ReminderDraft) -> ReminderDraft:
    title = " ".join(draft.title.split())
    if not title:
        raise ReminderError("Donne un titre au rappel.")
    note = (draft.note or "").strip() or None
    at = draft.remind_at.replace(second=0, microsecond=0)
    return ReminderDraft(title=title[:120], remind_on=draft.remind_on, remind_at=at, note=note and note[:500], race_id=draft.race_id)


def _check_race(db: Session, athlete_profile_id: UUID, race_id: UUID | None) -> None:
    if race_id is None:
        return
    found = db.scalar(select(Race.id).where(Race.id == race_id, Race.athlete_profile_id == athlete_profile_id))
    if found is None:
        raise ReminderError("Course introuvable.")


def _future(draft: ReminderDraft, now: datetime | None) -> None:
    if moment(draft) <= local_now(now):
        raise ReminderError("Choisis un jour et une heure à venir.")


def list_reminders(db: Session, athlete_profile_id: UUID, *, now: datetime | None = None) -> list[Reminder]:
    """À venir d'abord (le plus proche en tête), puis ceux déjà partis depuis 90 jours (le plus récent en tête)."""

    rows = db.scalars(select(Reminder).where(Reminder.athlete_profile_id == athlete_profile_id)).all()
    oldest = local_now(now).date() - timedelta(days=PAST_DAYS)
    upcoming = sorted((row for row in rows if row.sent_at is None), key=moment)
    past = sorted((row for row in rows if row.sent_at is not None and row.remind_on >= oldest), key=moment, reverse=True)
    return upcoming + past


def get_reminder(db: Session, athlete_profile_id: UUID, reminder_id: UUID) -> Reminder:
    reminder = db.scalar(
        select(Reminder).where(Reminder.id == reminder_id, Reminder.athlete_profile_id == athlete_profile_id)
    )
    if reminder is None:
        raise LookupError("Rappel introuvable.")
    return reminder


def create_reminder(db: Session, athlete_profile_id: UUID, draft: ReminderDraft, *, now: datetime | None = None) -> Reminder:
    draft = _clean(draft)
    _future(draft, now)
    _check_race(db, athlete_profile_id, draft.race_id)
    reminder = Reminder(
        athlete_profile_id=athlete_profile_id,
        title=draft.title,
        note=draft.note,
        remind_on=draft.remind_on,
        remind_at=draft.remind_at,
        race_id=draft.race_id,
    )
    db.add(reminder)
    db.commit()
    return reminder


def update_reminder(
    db: Session, athlete_profile_id: UUID, reminder_id: UUID, draft: ReminderDraft, *, now: datetime | None = None
) -> Reminder:
    reminder = get_reminder(db, athlete_profile_id, reminder_id)
    draft = _clean(draft)
    if moment(draft) != moment(reminder):
        # Nouveau moment : il doit être à venir, et le rappel repartira à ce moment-là.
        _future(draft, now)
        reminder.sent_at = None
        reminder.seen_at = None
    _check_race(db, athlete_profile_id, draft.race_id)
    reminder.title = draft.title
    reminder.note = draft.note
    reminder.remind_on = draft.remind_on
    reminder.remind_at = draft.remind_at
    reminder.race_id = draft.race_id
    db.commit()
    return reminder


def unread_count(db: Session, athlete_profile_id: UUID) -> int:
    """Rappels partis que l'athlète n'a pas encore vus sur la page Rappels (pastille du menu)."""

    return len(db.scalars(select(Reminder.id).where(
        Reminder.athlete_profile_id == athlete_profile_id,
        Reminder.sent_at.is_not(None),
        Reminder.seen_at.is_(None),
    )).all())


def mark_seen(db: Session, athlete_profile_id: UUID, reminders: list[Reminder]) -> None:
    """La page Rappels est ouverte : les rappels partis sont vus (la pastille du menu disparaît)."""

    now = datetime.now(timezone.utc).replace(tzinfo=None)  # UTC sans fuseau, comme sent_at
    changed = False
    for reminder in reminders:
        if reminder.athlete_profile_id == athlete_profile_id and reminder.sent_at is not None and reminder.seen_at is None:
            reminder.seen_at = now
            changed = True
    if changed:
        db.commit()


def delete_reminder(db: Session, athlete_profile_id: UUID, reminder_id: UUID) -> None:
    db.delete(get_reminder(db, athlete_profile_id, reminder_id))
    db.commit()


def race_names(db: Session, athlete_profile_id: UUID, race_ids: set[UUID]) -> dict[UUID, str]:
    if not race_ids:
        return {}
    rows = db.execute(
        select(Race.id, Race.name).where(Race.athlete_profile_id == athlete_profile_id, Race.id.in_(race_ids))
    ).all()
    return {row.id: row.name for row in rows}


def notification_text(reminder: Reminder, race_name: str | None) -> tuple[str, str, str]:
    """Titre, texte et adresse de la notification."""

    body = reminder.note or (f"Pour « {race_name} »." if race_name else "C'est le moment.")
    url = f"/races/{reminder.race_id}" if reminder.race_id and race_name else "/reminders"
    return f"Rappel : {reminder.title}", body, url


def send_due_reminders(db: Session, *, now: datetime | None = None) -> int:
    """Envoie les rappels arrivés à leur moment ; renvoie le nombre d'envois."""

    from opencoach.database.models import AthleteProfile
    from opencoach.services.push_notification import PushNotificationService

    current_local = local_now(now)
    rows = db.execute(
        select(Reminder, AthleteProfile.user_id)
        .join(AthleteProfile, AthleteProfile.id == Reminder.athlete_profile_id)
        .where(
            Reminder.sent_at.is_(None),
            Reminder.remind_on <= current_local.date(),
            AthleteProfile.user_id.is_not(None),
        )
    ).all()
    sent = 0
    for reminder, user_id in rows:
        if not is_due(reminder, current_local):
            continue
        name = race_names(db, reminder.athlete_profile_id, {reminder.race_id}).get(reminder.race_id) if reminder.race_id else None
        title, body, url = notification_text(reminder, name)
        # Noté avant l'envoi : une erreur ensuite ne le renverra pas en boucle.
        reminder.sent_at = (now or datetime.now(timezone.utc)).astimezone(timezone.utc).replace(tzinfo=None)
        db.commit()
        PushNotificationService(db).send_training_reminder(user_id=user_id, title=title, body=body, url=url, kind=REMINDER_KIND)
        db.commit()
        sent += 1
    return sent


def send_due_reminders_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_due_reminders(db)
        if sent:
            print(f"[INFO] Rappels envoyés ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Rappels impossibles : {exc}")
