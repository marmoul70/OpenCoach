"""Destination externe des sauvegardes (NAS), une seule ligne pour l'instance."""

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


BACKUP_EXPORT_SETTINGS_ID = 1


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class BackupExportSettings(Base):
    """Réglée dans Administration → Sauvegardes ; remplace ``OPENCOACH_BACKUP_EXPORT_DIR``."""

    __tablename__ = "backup_export_settings"

    # Toujours BACKUP_EXPORT_SETTINGS_ID.
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # "smb" : partage réseau du NAS ; "folder" : dossier déjà monté sur la VM.
    mode: Mapped[str] = mapped_column(String(10), nullable=False)
    smb_host: Mapped[str | None] = mapped_column(String(255), nullable=True)
    smb_share: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Sous-dossier dans le partage (créé s'il manque), vide = racine du partage.
    smb_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    smb_username: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Chiffré avec OPENCOACH_SECRET_KEY, jamais renvoyé par l'API.
    encrypted_password: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    folder_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Phrase secrète des copies chiffrées (.zip.enc), chiffrée avec OPENCOACH_SECRET_KEY,
    # jamais renvoyée. Vide : copies en clair.
    encrypted_passphrase: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    retention_days: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
