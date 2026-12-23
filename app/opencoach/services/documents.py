"""Documents de l'athlète : lecture, enregistrement chiffré et rappels.

Notification type ``documents`` (« Mes documents »), portée par la tâche des 15 minutes,
9 h–20 h (Paris) : un mois et une semaine avant la fin d'une pièce d'identité ou d'une
licence, puis à l'expiration. Chaque message ne part qu'une fois (``alerts_sent``).
"""

from __future__ import annotations

import json
from datetime import datetime, time, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.planning.documents import EXPIRING_KINDS, document_alert, document_label
from opencoach.security import SecretCipher
from opencoach.services.pps import ATHLETE_TIMEZONE

DOCUMENTS_KIND = "documents"
DOCUMENTS_URL_IN_APP = "/profile/documents"
_WINDOW_START = time(9, 0)
_WINDOW_END = time(20, 0)


def cipher() -> SecretCipher:
    return SecretCipher.from_env()


def read_fields(document) -> dict[str, str]:
    return json.loads(cipher().decrypt_bytes(document.fields_encrypted).decode())


def write_fields(document, fields: dict[str, str]) -> None:
    document.fields_encrypted = cipher().encrypt_bytes(json.dumps(fields, ensure_ascii=False).encode())


def send_document_alerts(db: Session, *, now: datetime | None = None) -> int:
    from opencoach.database.models import AthleteDocument, AthleteProfile
    from opencoach.services.notification_preferences import notification_enabled
    from opencoach.services.push_notification import PushNotificationService

    current = now or datetime.now(timezone.utc)
    local_now = current.astimezone(ATHLETE_TIMEZONE)
    if not _WINDOW_START <= local_now.time() < _WINDOW_END:
        return 0
    today = local_now.date()
    sent = 0
    rows = db.execute(
        select(AthleteDocument, AthleteProfile.user_id)
        .join(AthleteProfile, AthleteProfile.id == AthleteDocument.athlete_profile_id)
        .where(
            AthleteDocument.kind.in_(EXPIRING_KINDS),
            AthleteDocument.expires_on.is_not(None),
            AthleteProfile.user_id.is_not(None),
        )
    ).all()
    for document, user_id in rows:
        already = set(document.alerts_sent or [])
        label = document_label(document.kind, read_fields(document))
        alert = document_alert(document.kind, label, document.expires_on, today, already)
        if alert is None or not notification_enabled(db, user_id, DOCUMENTS_KIND):
            continue
        document.alerts_sent = sorted(already | {alert.key})
        db.commit()
        PushNotificationService(db).send_training_reminder(
            user_id=user_id, title=alert.title, body=alert.body, url=DOCUMENTS_URL_IN_APP, kind=DOCUMENTS_KIND,
        )
        db.commit()
        sent += 1
    return sent


def send_document_alerts_safely(db: Session) -> None:
    try:
        sent = send_document_alerts(db)
        if sent:
            print(f"[INFO] Rappels de documents envoyés ({sent}).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Rappels de documents impossibles : {exc}")


def athlete_document(db: Session, athlete_profile_id: UUID, kind: str):
    from opencoach.database.models import AthleteDocument

    return db.scalar(select(AthleteDocument).where(
        AthleteDocument.athlete_profile_id == athlete_profile_id, AthleteDocument.kind == kind,
    ))
