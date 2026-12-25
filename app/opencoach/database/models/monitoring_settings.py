"""Surveillance externe de l'instance (une seule ligne) : adresses de pulsation."""

from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


MONITORING_SETTINGS_ID = 1


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class MonitoringSettings(Base):
    """Réglée dans Administration → Surveillance. Les adresses contiennent un
    identifiant secret : chiffrées avec OPENCOACH_SECRET_KEY, jamais renvoyées en entier."""

    __tablename__ = "monitoring_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    # Pulsation du serveur, envoyée toutes les 15 min si le serveur répond.
    encrypted_heartbeat_url: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    # Pulsation de la sauvegarde, envoyée après chaque sauvegarde réussie et vérifiée.
    encrypted_backup_url: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    heartbeat_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    heartbeat_error: Mapped[str | None] = mapped_column(String(300), nullable=True)
    backup_ping_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    backup_error: Mapped[str | None] = mapped_column(String(300), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
