"""Destination externe des sauvegardes, réglée dans Administration → Sauvegardes.

Une seule ligne par instance (``backup_export_settings``). Le mot de passe du
NAS est chiffré avec ``OPENCOACH_SECRET_KEY`` et jamais renvoyé ; laissé vide,
il est gardé seulement pour la même adresse et le même identifiant. Sans ligne
enregistrée, l'ancienne variable ``OPENCOACH_BACKUP_EXPORT_DIR`` sert encore.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from sqlalchemy.orm import Session

from opencoach.backup.export import (
    DEFAULT_RETENTION_DAYS,
    ExportTarget,
    FolderTarget,
    SmbTarget,
    export_directory,
    export_retention_days,
)
from opencoach.database.models.backup_export_settings import (
    BACKUP_EXPORT_SETTINGS_ID,
    BackupExportSettings,
)
from opencoach.security import SecretCipher

MODES = ("smb", "folder")
MIN_RETENTION_DAYS = 1
MAX_RETENTION_DAYS = 3650
_HOST = re.compile(r"^[A-Za-z0-9][A-Za-z0-9.\-:\[\]]{0,252}$")
_NAME = re.compile(r"^[^\\/:*?\"<>|]{1,80}$")


class BackupExportSettingsError(ValueError):
    """Réglage incomplet ou invalide (message pour l'athlète)."""


@dataclass(frozen=True, slots=True)
class ExportDraft:
    mode: str
    enabled: bool = True
    smb_host: str | None = None
    smb_share: str | None = None
    smb_path: str | None = None
    smb_username: str | None = None
    # Vide = mot de passe enregistré gardé (même adresse et même identifiant).
    password: str | None = field(default=None, repr=False)
    folder_path: str | None = None
    retention_days: int = DEFAULT_RETENTION_DAYS


def stored_settings(db: Session) -> BackupExportSettings | None:
    return db.get(BackupExportSettings, BACKUP_EXPORT_SETTINGS_ID)


def _clean_path(raw: str | None) -> str:
    """Sous-dossier du partage : « Sauvegardes/OpenCoach » → « Sauvegardes\\OpenCoach »."""

    parts = [part.strip() for part in re.split(r"[\\/]+", raw or "") if part.strip()]
    if any(part in {".", ".."} or not _NAME.match(part) for part in parts):
        raise BackupExportSettingsError("Le sous-dossier contient un nom de dossier invalide.")
    return "\\".join(parts)


def _host_of(raw: str | None) -> str:
    """Adresse seule, même collée depuis le navigateur (« http://192.168.1.32/modules/… »)."""

    text = (raw or "").strip()
    text = re.sub(r"^[a-z]+://", "", text, flags=re.IGNORECASE).lstrip("\\/")
    return re.split(r"[\\/#?]", text, maxsplit=1)[0].strip()


def _share_of(raw: str | None) -> str:
    """Nom du partage : le dernier dossier d'un chemin ou d'une adresse collés.

    Un NAS partage en général un dossier sous son propre nom : « Volume/Backup/opencoach-backup »
    (chemin ou adresse de son explorateur de fichiers) devient « opencoach-backup ».
    """

    text = (raw or "").strip()
    if "://" in text:
        text = text.split("#", 1)[-1] if "#" in text else text.split("://", 1)[1]
    parts = [part.strip() for part in re.split(r"[\\/]+", text) if part.strip()]
    return parts[-1] if parts else ""


def _clean(draft: ExportDraft) -> ExportDraft:
    if draft.mode not in MODES:
        raise BackupExportSettingsError("Destination inconnue.")
    if not MIN_RETENTION_DAYS <= draft.retention_days <= MAX_RETENTION_DAYS:
        raise BackupExportSettingsError("La durée de conservation doit être comprise entre 1 et 3 650 jours.")
    if draft.mode == "folder":
        folder = (draft.folder_path or "").strip()
        if not folder.startswith("/"):
            raise BackupExportSettingsError("Indique le chemin complet du dossier, par exemple /mnt/nas/opencoach.")
        return ExportDraft(mode="folder", enabled=draft.enabled, folder_path=folder, retention_days=draft.retention_days)
    host = _host_of(draft.smb_host)
    share = _share_of(draft.smb_share)
    if not _HOST.match(host):
        raise BackupExportSettingsError("Indique l'adresse du NAS, par exemple 192.168.1.20.")
    if not _NAME.match(share):
        raise BackupExportSettingsError(
            "Indique le nom du partage SMB du dossier, par exemple « opencoach-backup »."
        )
    return ExportDraft(
        mode="smb",
        enabled=draft.enabled,
        smb_host=host,
        smb_share=share,
        smb_path=_clean_path(draft.smb_path) or None,
        smb_username=(draft.smb_username or "").strip() or None,
        password=draft.password or None,
        retention_days=draft.retention_days,
    )


def _password_for(db: Session, draft: ExportDraft) -> bytes | None:
    """Mot de passe chiffré : le nouveau, ou l'ancien pour le même NAS et le même identifiant."""

    if draft.mode != "smb" or not draft.smb_username:
        return None
    if draft.password:
        return SecretCipher.from_env().encrypt(draft.password)
    stored = stored_settings(db)
    if stored is not None and stored.smb_host == draft.smb_host and stored.smb_username == draft.smb_username:
        return stored.encrypted_password
    return None


def target_for(db: Session, draft: ExportDraft) -> ExportTarget:
    """Destination d'un réglage (pas encore enregistré, pour « Tester »)."""

    draft = _clean(draft)
    if draft.mode == "folder":
        return FolderTarget(Path(draft.folder_path))
    encrypted = _password_for(db, draft)
    password = SecretCipher.from_env().decrypt(encrypted) if encrypted else None
    return SmbTarget(
        host=draft.smb_host, share=draft.smb_share, path=draft.smb_path or "",
        username=draft.smb_username, password=password,
    )


def save_settings(db: Session, draft: ExportDraft) -> BackupExportSettings:
    draft = _clean(draft)
    encrypted = _password_for(db, draft)
    stored = stored_settings(db) or BackupExportSettings(id=BACKUP_EXPORT_SETTINGS_ID)
    stored.mode = draft.mode
    stored.enabled = draft.enabled
    stored.smb_host = draft.smb_host
    stored.smb_share = draft.smb_share
    stored.smb_path = draft.smb_path
    stored.smb_username = draft.smb_username
    stored.encrypted_password = encrypted
    stored.folder_path = draft.folder_path
    stored.retention_days = draft.retention_days
    db.add(stored)
    db.commit()
    return stored


def draft_of(stored: BackupExportSettings) -> ExportDraft:
    return ExportDraft(
        mode=stored.mode, enabled=stored.enabled, smb_host=stored.smb_host, smb_share=stored.smb_share,
        smb_path=stored.smb_path, smb_username=stored.smb_username, folder_path=stored.folder_path,
        retention_days=stored.retention_days,
    )


def load_destination(db: Session | None) -> tuple[ExportTarget, int] | None:
    """Destination de la copie de nuit et sa durée de conservation, ou None."""

    stored = stored_settings(db) if db is not None else None
    if stored is not None:
        if not stored.enabled:
            return None
        return target_for(db, draft_of(stored)), stored.retention_days
    directory = export_directory()
    if directory is None:
        return None
    return FolderTarget(directory), export_retention_days()


def save_passphrase(db: Session, passphrase: str | None) -> BackupExportSettings:
    """Phrase secrète des copies ; ``None`` ou vide : copies en clair."""

    from opencoach.backup.encryption import check_passphrase

    stored = stored_settings(db)
    if stored is None:
        raise BackupExportSettingsError("Règle d'abord la copie vers le NAS.")
    if passphrase:
        try:
            stored.encrypted_passphrase = SecretCipher.from_env().encrypt(check_passphrase(passphrase))
        except ValueError as exc:
            raise BackupExportSettingsError(str(exc)) from exc
    else:
        stored.encrypted_passphrase = None
    db.commit()
    return stored


def load_passphrase(db: Session | None) -> str | None:
    if db is None:
        return None
    stored = stored_settings(db)
    if stored is None or not stored.encrypted_passphrase:
        return None
    return SecretCipher.from_env().decrypt(stored.encrypted_passphrase)
