"""Confidentialité et conditions d'utilisation : responsable, version, consentement.

Les textes sont dans l'écran (``modules/legal/legalContent.ts``). Toute
modification de fond des textes augmente ``TERMS_VERSION`` : chaque compte les
accepte de nouveau à sa prochaine ouverture de l'application.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.database.models.legal_settings import LEGAL_SETTINGS_ID, LegalSettings
from opencoach.database.models.user import User

TERMS_VERSION = 2
TERMS_UPDATED_ON = "2026-12-25"
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class LegalError(ValueError):
    pass


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def legal_info(db: Session) -> dict:
    settings = db.get(LegalSettings, LEGAL_SETTINGS_ID)
    return {
        "controller_name": settings.controller_name if settings else "",
        "contact_email": settings.contact_email if settings else "",
        "version": TERMS_VERSION,
        "updated_on": TERMS_UPDATED_ON,
    }


def save_legal_info(db: Session, *, controller_name: str, contact_email: str) -> dict:
    name = " ".join((controller_name or "").split())
    email = (contact_email or "").strip()
    if not name:
        raise LegalError("Indique le nom de la personne (ou de l'association) responsable de ce serveur.")
    if len(name) > 120:
        raise LegalError("Nom trop long : 120 caractères au plus.")
    if not _EMAIL.match(email) or len(email) > 255:
        raise LegalError("Indique une adresse e-mail de contact valide.")
    settings = db.get(LegalSettings, LEGAL_SETTINGS_ID)
    if settings is None:
        settings = LegalSettings(id=LEGAL_SETTINGS_ID)
        db.add(settings)
    settings.controller_name, settings.contact_email = name, email
    db.commit()
    return legal_info(db)


def terms_state(user: User) -> dict:
    accepted = user.terms_version is not None and user.terms_version >= TERMS_VERSION
    return {
        "version": TERMS_VERSION,
        "accepted_version": user.terms_version,
        "accepted_at": user.terms_accepted_at.isoformat() if user.terms_accepted_at else None,
        "accepted": accepted,
    }


def accept_terms(db: Session, user_id: UUID, version: int) -> dict:
    if version != TERMS_VERSION:
        raise LegalError("Ces conditions ont changé entre-temps : relis-les puis accepte de nouveau.")
    user = db.get(User, user_id)
    if user is None:
        raise LegalError("Compte introuvable.")
    user.terms_version, user.terms_accepted_at = TERMS_VERSION, _now()
    db.commit()
    return terms_state(user)
