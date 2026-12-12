"""Serveur d'envoi des e-mails de l'instance (une seule ligne)."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


MAIL_SETTINGS_ID = 1


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class MailSettings(Base):
    """Configuration SMTP, réglée dans Administration → E-mail."""

    __tablename__ = "mail_settings"

    # Toujours MAIL_SETTINGS_ID : un seul serveur par instance.
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    host: Mapped[str] = mapped_column(String(255), nullable=False)
    port: Mapped[int] = mapped_column(Integer, nullable=False)
    # "starttls", "ssl" ou "none".
    security: Mapped[str] = mapped_column(String(10), nullable=False)
    # Vide : serveur sans authentification.
    username: Mapped[str | None] = mapped_column(String(320), nullable=True)
    # Chiffré avec OPENCOACH_SECRET_KEY, jamais renvoyé par l'API.
    encrypted_password: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    from_email: Mapped[str] = mapped_column(String(320), nullable=False)
    from_name: Mapped[str] = mapped_column(String(100), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
