"""Confidentialité de l'instance (une seule ligne) : qui est responsable des données."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


LEGAL_SETTINGS_ID = 1


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class LegalSettings(Base):
    """Réglée dans Administration → Confidentialité, affichée dans les pages publiques."""

    __tablename__ = "legal_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    controller_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
