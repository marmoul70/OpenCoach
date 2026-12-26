"""Messages des athlètes à l'administrateur : un problème ou une idée.

Un message prévient les administrateurs (notification ``feedback``) ; une
réponse prévient l'athlète (``feedback_replies``) avec le texte de la réponse.
Seuls le texte, l'adresse de la page (sans paramètres) et la version partent :
aucune donnée d'entraînement.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteProfile, FeedbackMessage, User

KINDS = {"problem": "Problème", "idea": "Idée"}
MAX_LENGTH = 2000
ADMIN_KIND = "feedback"
REPLY_KIND = "feedback_replies"
ADMIN_URL = "/admin?section=messages"
USER_URL = "/?feedback=1"


class FeedbackError(ValueError):
    """Message refusé (vide, type inconnu)."""


@dataclass(frozen=True)
class AdminMessage:
    message: FeedbackMessage
    author: str


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _clean_page(page: str | None) -> str | None:
    text = (page or "").split("?", 1)[0].split("#", 1)[0].strip()
    return text[:200] if text.startswith("/") else None


def _excerpt(text: str, size: int = 120) -> str:
    flat = " ".join(text.split())
    return flat if len(flat) <= size else flat[: size - 1].rstrip() + "…"


def author_name(db: Session, user_id: UUID) -> str:
    profile = db.scalar(select(AthleteProfile).where(AthleteProfile.user_id == user_id))
    name = " ".join(part for part in (getattr(profile, "first_name", None), getattr(profile, "last_name", None)) if part)
    if name:
        return name
    user = db.get(User, user_id)
    return (user.username if user else None) or "Un athlète"


def submit(db: Session, user_id: UUID, *, kind: str, message: str, page: str | None, app_version: str | None) -> FeedbackMessage:
    text = message.strip()
    if kind not in KINDS:
        raise FeedbackError("Choisis « Un problème » ou « Une idée ».")
    if not text:
        raise FeedbackError("Écris ton message.")
    row = FeedbackMessage(
        user_id=user_id,
        kind=kind,
        message=text[:MAX_LENGTH],
        page=_clean_page(page),
        app_version=(app_version or "").strip()[:20] or None,
    )
    db.add(row)
    db.commit()
    _notify_admins(db, row, author_name(db, user_id))
    return row


def list_mine(db: Session, user_id: UUID) -> list[FeedbackMessage]:
    return list(
        db.scalars(
            select(FeedbackMessage).where(FeedbackMessage.user_id == user_id).order_by(FeedbackMessage.created_at.desc())
        ).all()
    )


def list_all(db: Session) -> list[AdminMessage]:
    rows = db.scalars(select(FeedbackMessage).order_by(FeedbackMessage.created_at.desc()).limit(500)).all()
    names: dict[UUID, str] = {}
    result = []
    for row in rows:
        if row.user_id not in names:
            names[row.user_id] = author_name(db, row.user_id)
        result.append(AdminMessage(message=row, author=names[row.user_id]))
    return result


def unread_count(db: Session) -> int:
    return len(db.scalars(select(FeedbackMessage.id).where(FeedbackMessage.read_at.is_(None))).all())


def _get(db: Session, message_id: UUID) -> FeedbackMessage:
    row = db.get(FeedbackMessage, message_id)
    if row is None:
        raise LookupError("Message introuvable.")
    return row


def mark_read(db: Session, message_id: UUID, read: bool = True) -> FeedbackMessage:
    row = _get(db, message_id)
    row.read_at = (row.read_at or _now()) if read else None
    db.commit()
    return row


def reply(db: Session, message_id: UUID, text: str) -> FeedbackMessage:
    answer = text.strip()
    if not answer:
        raise FeedbackError("Écris ta réponse.")
    row = _get(db, message_id)
    row.reply = answer[:MAX_LENGTH]
    row.replied_at = _now()
    row.read_at = row.read_at or row.replied_at
    db.commit()
    _notify_author(db, row)
    return row


def delete(db: Session, message_id: UUID) -> None:
    db.delete(_get(db, message_id))
    db.commit()


def _send(db: Session, user_id: UUID, *, title: str, body: str, url: str, kind: str) -> None:
    from opencoach.services.push_notification import PushNotificationService

    try:
        PushNotificationService(db).send_training_reminder(
            user_id=user_id, title=title, body=body, url=url, kind=kind, category="system"
        )
        db.commit()
    except Exception:  # noqa: BLE001 - le message reste enregistré et visible dans la page
        db.rollback()


def _notify_admins(db: Session, row: FeedbackMessage, name: str) -> None:
    admins = db.scalars(select(User.id).where(User.is_admin.is_(True), User.active.is_(True))).all()
    label = "un problème" if row.kind == "problem" else "une idée"
    # L'auteur est prévenu aussi s'il est admin : sinon un admin seul ne voit jamais la notification fonctionner.
    for admin_id in admins:
        _send(
            db, admin_id,
            title=f"{name} signale {label}",
            body=_excerpt(row.message),
            url=ADMIN_URL,
            kind=ADMIN_KIND,
        )


def _notify_author(db: Session, row: FeedbackMessage) -> None:
    _send(
        db, row.user_id,
        title="Réponse à ton message",
        body=_excerpt(row.reply or "", 400),
        url=USER_URL,
        kind=REPLY_KIND,
    )
