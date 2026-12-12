"""Configuration SMTP : lue en base, avec repli sur l'ancien ``.env``.

Le repli ne sert qu'aux instances qui n'ont encore rien enregistré dans
Administration → E-mail : dès qu'une configuration existe en base, les
variables ``SMTP_*`` sont ignorées.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field

from sqlalchemy.orm import Session

from opencoach.database.models.mail_settings import (
    MAIL_SETTINGS_ID,
    MailSettings,
)
from opencoach.security import SecretCipher


@dataclass(frozen=True, slots=True)
class SmtpConfig:
    host: str
    port: int
    security: str
    username: str | None
    # Absent des journaux et des traces d'erreur.
    password: str | None = field(repr=False)
    from_email: str
    from_name: str


class MailNotConfiguredError(RuntimeError):
    """Aucun serveur d'e-mails n'est configuré."""


def stored_settings(db: Session) -> MailSettings | None:
    return db.get(MailSettings, MAIL_SETTINGS_ID)


def environment_config() -> SmtpConfig | None:
    """Anciennes variables ``SMTP_*``, si elles sont complètes."""

    values = {
        name: os.getenv(f"SMTP_{name}", "").strip()
        for name in ("HOST", "PORT", "USERNAME", "PASSWORD", "FROM_EMAIL")
    }
    if not all(values.values()) or not values["PORT"].isdigit():
        return None
    return SmtpConfig(
        host=values["HOST"],
        port=int(values["PORT"]),
        security="starttls",
        username=values["USERNAME"],
        password=values["PASSWORD"],
        from_email=values["FROM_EMAIL"],
        from_name=os.getenv("SMTP_FROM_NAME", "").strip() or "OpenCoach",
    )


def load_smtp_config(db: Session) -> SmtpConfig:
    """Configuration prête à l'envoi (mot de passe déchiffré)."""

    stored = stored_settings(db)
    if stored is None:
        config = environment_config()
        if config is None:
            raise MailNotConfiguredError("Aucun serveur d'e-mails n'est configuré.")
        return config
    password = (
        SecretCipher.from_env().decrypt(stored.encrypted_password)
        if stored.encrypted_password
        else None
    )
    return SmtpConfig(
        host=stored.host,
        port=stored.port,
        security=stored.security,
        username=stored.username,
        password=password,
        from_email=stored.from_email,
        from_name=stored.from_name,
    )


def save_smtp_config(
    db: Session,
    *,
    host: str,
    port: int,
    security: str,
    username: str | None,
    password: str | None,
    from_email: str,
    from_name: str,
) -> MailSettings:
    """Enregistre la configuration ; ``password`` vide = inchangé.

    Le mot de passe connu n'est repris que pour le même serveur et le
    même identifiant : changer de serveur ne doit pas lui envoyer le
    mot de passe du précédent.
    """

    stored = stored_settings(db)
    encrypted: bytes | None = None
    if username:
        if password:
            encrypted = SecretCipher.from_env().encrypt(password)
        elif stored is not None:
            if stored.host == host and stored.username == username:
                encrypted = stored.encrypted_password
        else:
            previous = environment_config()
            if (
                previous is not None
                and previous.host == host
                and previous.username == username
            ):
                encrypted = SecretCipher.from_env().encrypt(previous.password or "")
        if encrypted is None:
            raise ValueError("Saisis le mot de passe de ce serveur.")

    if stored is None:
        stored = MailSettings(id=MAIL_SETTINGS_ID)
        db.add(stored)
    stored.host = host
    stored.port = port
    stored.security = security
    stored.username = username or None
    stored.encrypted_password = encrypted
    stored.from_email = from_email
    stored.from_name = from_name
    db.commit()
    return stored
