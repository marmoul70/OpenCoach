"""Copie des sauvegardes vers un dossier externe (NAS, disque monté…).

Le dossier est donné par ``OPENCOACH_BACKUP_EXPORT_DIR``. Il doit déjà
exister : si le partage réseau n'est pas monté, la copie échoue au lieu
d'écrire en silence sur le disque local. Copie atomique (fichier
temporaire puis renommage), puis rétention propre au dossier
(``OPENCOACH_BACKUP_EXPORT_RETENTION_DAYS``, 30 jours par défaut) : seules
les archives ``opencoach-*.zip`` y sont supprimées.
"""

from __future__ import annotations

import json
import os
import re
import shutil
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

from opencoach.database.session import PROJECT_ROOT

EXPORT_STATUS_PATH = PROJECT_ROOT / "data" / "backups" / "export-status.json"
DEFAULT_RETENTION_DAYS = 30
_ARCHIVE = re.compile(r"^opencoach-(\d{4}-\d{2}-\d{2}_\d{6})\.zip$")


class BackupExportError(RuntimeError):
    """Copie vers le dossier externe impossible."""


@dataclass(frozen=True, slots=True)
class BackupExportResult:
    path: Path
    deleted: int


def export_directory() -> Path | None:
    raw = os.environ.get("OPENCOACH_BACKUP_EXPORT_DIR", "").strip()
    return Path(raw).expanduser() if raw else None


def export_retention_days() -> int:
    try:
        return max(1, int(os.environ.get("OPENCOACH_BACKUP_EXPORT_RETENTION_DAYS", DEFAULT_RETENTION_DAYS)))
    except ValueError:
        return DEFAULT_RETENTION_DAYS


def export_backup(
    archive: Path,
    directory: Path,
    *,
    retention_days: int = DEFAULT_RETENTION_DAYS,
    now: datetime | None = None,
) -> BackupExportResult:
    if not archive.is_file():
        raise BackupExportError(f"Sauvegarde introuvable : {archive.name}.")
    if not directory.is_dir():
        raise BackupExportError(
            f"Le dossier d'export {directory} n'existe pas (partage non monté ?)."
        )
    if not os.access(directory, os.W_OK):
        raise BackupExportError(f"Le dossier d'export {directory} n'est pas accessible en écriture.")

    destination = directory / archive.name
    temporary = directory / f".{archive.name}.partiel"
    try:
        with archive.open("rb") as source, temporary.open("wb") as target:
            shutil.copyfileobj(source, target, length=1024 * 1024)
            target.flush()
            os.fsync(target.fileno())
        if temporary.stat().st_size != archive.stat().st_size:
            raise BackupExportError("Copie incomplète : taille différente de l'original.")
        os.chmod(temporary, 0o600)
        temporary.replace(destination)
    except OSError as exc:
        raise BackupExportError(f"Copie vers {directory} impossible : {exc.strerror or exc}.") from exc
    finally:
        temporary.unlink(missing_ok=True)

    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=retention_days)
    deleted = 0
    for candidate in directory.iterdir():
        match = _ARCHIVE.match(candidate.name)
        if not match or candidate == destination or not candidate.is_file():
            continue
        created = datetime.strptime(match.group(1), "%Y-%m-%d_%H%M%S").replace(tzinfo=timezone.utc)
        if created < cutoff:
            candidate.unlink(missing_ok=True)
            deleted += 1
    return BackupExportResult(path=destination, deleted=deleted)


def write_export_status(*, status: str, directory: Path | None, filename: str | None, error: str | None) -> None:
    EXPORT_STATUS_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "status": status,
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "directory": str(directory) if directory else None,
        "filename": filename,
        "error": error,
    }
    temporary = EXPORT_STATUS_PATH.with_suffix(".tmp")
    temporary.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(EXPORT_STATUS_PATH)


def read_export_status() -> dict | None:
    try:
        return json.loads(EXPORT_STATUS_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def run_export(archive: Path) -> BackupExportResult | None:
    """Copie l'archive si un dossier est configuré ; consigne le résultat."""

    directory = export_directory()
    if directory is None:
        return None
    try:
        result = export_backup(archive, directory, retention_days=export_retention_days())
    except BackupExportError as exc:
        write_export_status(status="failed", directory=directory, filename=archive.name, error=str(exc))
        raise
    write_export_status(status="success", directory=directory, filename=archive.name, error=None)
    return result
