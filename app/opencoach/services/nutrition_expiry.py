"""Péremption des produits de nutrition : état et rappels.

Deux rappels par lot : 30 jours avant la date, puis une fois périmé. Un lot
marqué terminé n'en reçoit plus. Lancé par la tâche COROS des 15 minutes
(``commands/sync_coros.py``), en journée seulement.
"""

from __future__ import annotations

from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteProfile, BudgetEntry

ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")
EXPIRY_KIND = "nutrition_expiry"
EXPIRY_TITLE = "Produits à vérifier"
EXPIRY_URL = "/nutrition"
SOON_DAYS = 30
_WINDOW_START = time(9, 0)
_WINDOW_END = time(20, 0)
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
)


def expiry_status(expires_on: date | None, today: date) -> str | None:
    """``expired``, ``soon`` ou ``None``. Le jour même, le produit est encore bon."""

    if expires_on is None:
        return None
    days = (expires_on - today).days
    if days < 0:
        return "expired"
    return "soon" if days <= SOON_DAYS else None


def _sentence(entry: BudgetEntry, status: str) -> str:
    day = "1er" if entry.expires_on.day == 1 else str(entry.expires_on.day)
    when = f"{day} {_MONTHS[entry.expires_on.month - 1]} {entry.expires_on.year}"
    if status == "expired":
        return f"{entry.label} : périmé depuis le {when}."
    return f"{entry.label} : à consommer avant le {when}."


def send_expiry_reminders(db: Session, *, now: datetime | None = None) -> int:
    """Un seul message par athlète, même pour plusieurs produits."""

    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    local_now = (now or datetime.now(timezone.utc)).astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    today = local_now.date()

    rows = db.execute(
        select(BudgetEntry, AthleteProfile.user_id)
        .join(AthleteProfile, AthleteProfile.id == BudgetEntry.athlete_profile_id)
        .where(
            AthleteProfile.user_id.is_not(None),
            BudgetEntry.kind == "nutrition",
            BudgetEntry.finished.is_(False),
            BudgetEntry.expires_on.is_not(None),
        )
        .order_by(BudgetEntry.expires_on)
    ).all()
    due: dict = {}
    for entry, user_id in rows:
        status = expiry_status(entry.expires_on, today)
        if status is not None and status != entry.expiry_notified:
            due.setdefault(user_id, []).append((entry, status))

    sent = 0
    for user_id, entries in due.items():
        if not notification_enabled(db, user_id, EXPIRY_KIND):
            continue
        PushNotificationService(db).send_training_reminder(
            user_id=user_id,
            title=EXPIRY_TITLE,
            body=" ".join(_sentence(entry, status) for entry, status in entries),
            url=EXPIRY_URL,
            kind=EXPIRY_KIND,
        )
        for entry, status in entries:
            entry.expiry_notified = status
        db.commit()
        sent += 1
    return sent


def send_expiry_reminders_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        sent = send_expiry_reminders(db)
        if sent:
            print(f"[INFO] Rappel de péremption envoyé ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Rappel de péremption impossible : {exc}")
