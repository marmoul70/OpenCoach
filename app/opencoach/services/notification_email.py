"""E-mail en secours des notifications.

Un athlète sans appareil abonné aux notifications (appli pas installée,
notifications refusées sur iPhone…) reçoit par e-mail les messages importants
(``EMAIL_KINDS``), s'il ne l'a pas coupé et si un serveur d'e-mails est réglé.
Un échec d'envoi n'empêche jamais la notification d'être enregistrée.
"""

from __future__ import annotations

import logging
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.services.notification_preferences import EMAIL_KINDS, email_fallback_enabled

logger = logging.getLogger("opencoach.notification_email")

FOOTER = (
    "\n\n—\nTu reçois cet e-mail car aucun de tes appareils ne reçoit les notifications d'OpenCoach. "
    "Pour les recevoir sur ton téléphone, installe l'application et active les notifications ; "
    "pour couper ces e-mails : Réglages → Notifications."
)


def mail_ready(db: Session) -> bool:
    from opencoach.services.mail_settings import MailNotConfiguredError, load_smtp_config

    try:
        load_smtp_config(db)
    except MailNotConfiguredError:
        return False
    except Exception:  # noqa: BLE001 - réglage illisible : pas d'e-mail
        return False
    return True


def send_fallback_email(db: Session, *, user_id: UUID, kind: str | None, title: str, body: str) -> bool:
    """Vrai si l'e-mail est parti."""

    if kind not in EMAIL_KINDS or not email_fallback_enabled(db, user_id):
        return False
    from opencoach.database.models import User
    from opencoach.services.mail_settings import MailNotConfiguredError, load_smtp_config

    user = db.get(User, user_id)
    if user is None or not user.active or not user.email:
        return False
    try:
        config = load_smtp_config(db)
    except MailNotConfiguredError:
        return False
    except Exception:  # noqa: BLE001
        logger.warning("Réglage du serveur d'e-mails illisible : notification gardée sans e-mail.")
        return False
    try:
        _deliver(config, recipient_email=user.email, subject=f"OpenCoach · {title}", body=f"{body}{FOOTER}")
    except Exception as exc:  # noqa: BLE001 - la notification reste dans l'application
        logger.warning("E-mail de secours non envoyé (%s).", type(exc).__name__)
        return False
    return True


def _deliver(config, **message) -> None:
    """Envoi réel ; remplacé dans les tests (``conftest.py``) : jamais de vrai e-mail."""

    from opencoach.email_service import send_email

    send_email(config, **message)
