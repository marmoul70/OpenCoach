"""Notifications vues : ouvrir la liste vers laquelle une notification mène la marque comme lue.

Sans cela, la bulle de l'avatar restait allumée alors que le message (réponse de
l'admin, nouveau message d'un athlète, demande d'invitation) avait déjà été lu.
"""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import update
from sqlalchemy.orm import Session

from opencoach.database.models import Notification


def mark_seen(db: Session, user_id: UUID, url: str) -> int:
    """Marque lues les notifications non lues de ce compte qui mènent à `url` ; renvoie leur nombre."""

    result = db.execute(
        update(Notification)
        .where(Notification.user_id == user_id, Notification.url == url, Notification.read_at.is_(None))
        .values(read_at=datetime.now(UTC).replace(tzinfo=None))  # heure UTC sans fuseau, comme le dépôt
    )
    db.commit()
    return result.rowcount or 0
