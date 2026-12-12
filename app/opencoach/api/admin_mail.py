"""Serveur d'e-mails de l'instance, réglé par l'administrateur.

Le mot de passe n'est jamais renvoyé : la réponse dit seulement s'il est
enregistré.
"""

from __future__ import annotations

import logging
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import require_admin
from opencoach.database.models.user import User
from opencoach.database.session import get_db
from opencoach.email_service import describe_mail_error, send_test_email
from opencoach.security import SecretCipherError
from opencoach.services.mail_settings import (
    MailNotConfiguredError,
    environment_config,
    load_smtp_config,
    save_smtp_config,
    stored_settings,
)


logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin/mail", tags=["admin"])

EMAIL_PATTERN = r"^[^@\s<>,;]+@[^@\s<>,;]+\.[^@\s<>,;]+$"
Security = Literal["starttls", "ssl", "none"]


class MailSettingsResponse(BaseModel):
    # "database", "environment" (anciennes variables du .env) ou None.
    source: Literal["database", "environment"] | None
    host: str = ""
    port: int = 587
    security: Security = "starttls"
    username: str = ""
    password_set: bool = False
    from_email: str = ""
    from_name: str = "OpenCoach"
    # Destinataire proposé pour l'e-mail de test.
    admin_email: str


class MailSettingsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    host: str = Field(min_length=1, max_length=255, pattern=r"^[A-Za-z0-9._:-]+$")
    port: int = Field(ge=1, le=65535)
    security: Security
    username: str = Field(default="", max_length=320)
    # Vide : mot de passe inchangé.
    password: str = Field(default="", max_length=500)
    from_email: str = Field(max_length=320, pattern=EMAIL_PATTERN)
    from_name: str = Field(default="OpenCoach", max_length=100, pattern=r"^[^\r\n]*$")


class MailTestRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    recipient: str = Field(max_length=320, pattern=EMAIL_PATTERN)


def _response(db: Session, admin_id: UUID) -> MailSettingsResponse:
    admin_email = db.get(User, admin_id).email
    stored = stored_settings(db)
    if stored is not None:
        return MailSettingsResponse(
            source="database",
            host=stored.host,
            port=stored.port,
            security=stored.security,
            username=stored.username or "",
            password_set=stored.encrypted_password is not None,
            from_email=stored.from_email,
            from_name=stored.from_name,
            admin_email=admin_email,
        )
    legacy = environment_config()
    if legacy is None:
        return MailSettingsResponse(source=None, admin_email=admin_email)
    return MailSettingsResponse(
        source="environment",
        host=legacy.host,
        port=legacy.port,
        security=legacy.security,
        username=legacy.username or "",
        password_set=True,
        from_email=legacy.from_email,
        from_name=legacy.from_name,
        admin_email=admin_email,
    )


@router.get("", response_model=MailSettingsResponse)
def get_mail_settings(
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MailSettingsResponse:
    return _response(db, admin_id)


@router.put("", response_model=MailSettingsResponse)
def put_mail_settings(
    payload: MailSettingsRequest,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MailSettingsResponse:
    try:
        save_smtp_config(
            db,
            host=payload.host,
            port=payload.port,
            security=payload.security,
            username=payload.username or None,
            password=payload.password or None,
            from_email=payload.from_email,
            from_name=payload.from_name or "OpenCoach",
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except SecretCipherError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return _response(db, admin_id)


@router.post("/test")
def test_mail_settings(
    payload: MailTestRequest,
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Envoie un e-mail de test avec la configuration enregistrée."""

    try:
        config = load_smtp_config(db)
    except MailNotConfiguredError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except SecretCipherError as exc:
        raise HTTPException(
            status_code=409,
            detail="Le mot de passe enregistré est illisible : saisis-le à nouveau.",
        ) from exc
    try:
        send_test_email(config, recipient_email=payload.recipient)
    except Exception as exc:  # noqa: BLE001  (toute cause est expliquée à l'admin)
        logger.warning("E-mail de test refusé : %s", type(exc).__name__)
        # 422 plutôt que 502 : Cloudflare remplace le corps des réponses 502.
        raise HTTPException(status_code=422, detail=describe_mail_error(exc)) from exc
    return {"message": f"E-mail de test envoyé à {payload.recipient}."}
