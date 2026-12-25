"""Copie des sauvegardes vers une destination externe (NAS).

Deux destinations possibles, réglées dans Administration → Sauvegardes
(``services/backup_export_settings.py``) :

- ``SmbTarget`` : le partage réseau SMB du NAS (Synology, QNAP, TrueNAS,
  ZimaOS, Windows…), écrit directement par OpenCoach, sans montage ni droit root ;
- ``FolderTarget`` : un dossier déjà monté sur la VM. Il doit exister : si le
  partage n'est pas monté, la copie échoue au lieu d'écrire en silence sur le
  disque local.

Sans réglage enregistré, l'ancienne variable ``OPENCOACH_BACKUP_EXPORT_DIR``
sert encore. Copie atomique (fichier temporaire, taille vérifiée, puis
renommage), puis rétention propre à la destination : seules les archives
``opencoach-*.zip`` (ou ``.zip.enc``, chiffrées par une phrase secrète) y sont supprimées.
"""

from __future__ import annotations

import json
import os
import re
import shutil
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Protocol

from opencoach.database.session import PROJECT_ROOT

EXPORT_STATUS_PATH = PROJECT_ROOT / "data" / "backups" / "export-status.json"
DEFAULT_RETENTION_DAYS = 30
TEST_FILE = ".opencoach-test"
_ARCHIVE = re.compile(r"^opencoach-(\d{4}-\d{2}-\d{2}_\d{6})\.zip(\.enc)?$")
_CHUNK = 1024 * 1024


class BackupExportError(RuntimeError):
    """Copie vers la destination externe impossible."""


@dataclass(frozen=True, slots=True)
class BackupExportResult:
    destination: str
    filename: str
    deleted: int
    # Dossier local seulement.
    path: Path | None = None


class ExportTarget(Protocol):
    label: str

    def check(self) -> None: ...

    def upload(self, archive: Path) -> Path | None: ...

    def archives(self) -> list[str]: ...

    def remove(self, name: str) -> None: ...

    def close(self) -> None: ...


# --- Dossier monté sur la VM ---


@dataclass(slots=True)
class FolderTarget:
    directory: Path

    @property
    def label(self) -> str:
        return str(self.directory)

    def check(self) -> None:
        if not self.directory.is_dir():
            raise BackupExportError(f"Le dossier d'export {self.directory} n'existe pas (partage non monté ?).")
        if not os.access(self.directory, os.W_OK):
            raise BackupExportError(f"Le dossier d'export {self.directory} n'est pas accessible en écriture.")

    def upload(self, archive: Path) -> Path:
        destination = self.directory / archive.name
        temporary = self.directory / f".{archive.name}.partiel"
        try:
            with archive.open("rb") as source, temporary.open("wb") as target:
                shutil.copyfileobj(source, target, length=_CHUNK)
                target.flush()
                os.fsync(target.fileno())
            if temporary.stat().st_size != archive.stat().st_size:
                raise BackupExportError("Copie incomplète : taille différente de l'original.")
            os.chmod(temporary, 0o600)
            temporary.replace(destination)
        except OSError as exc:
            raise BackupExportError(f"Copie vers {self.directory} impossible : {exc.strerror or exc}.") from exc
        finally:
            temporary.unlink(missing_ok=True)
        return destination

    def archives(self) -> list[str]:
        return [item.name for item in self.directory.iterdir() if item.is_file()]

    def remove(self, name: str) -> None:
        (self.directory / name).unlink(missing_ok=True)

    def close(self) -> None:
        return None


# --- Partage réseau du NAS (SMB) ---


def _smb_message(exc: BaseException, target: SmbTarget) -> str:
    """Erreur SMB dite simplement ; jamais le mot de passe."""

    text = f"{type(exc).__name__} {exc}"
    if "Authentication" in text or "LOGON_FAILURE" in text or "logon failure" in text.lower():
        return "Le NAS refuse l'identifiant ou le mot de passe."
    if "BAD_NETWORK_NAME" in text or "BadNetworkName" in text:
        return (
            f"Le partage « {target.share} » n'existe pas sur le NAS : vérifie que le partage SMB du dossier est activé "
            "et que son nom est bien écrit."
        )
    if "guest" in text.lower() or "signing key" in text.lower():
        return "Le NAS t'a connecté en invité : indique un utilisateur du NAS et son mot de passe."
    if "ACCESS_DENIED" in text or "AccessDenied" in text:
        return "Le NAS refuse l'écriture dans ce dossier : donne le droit d'écriture à cet utilisateur."
    if isinstance(exc, (OSError, ValueError)) or "connect" in text.lower() or "timed out" in text.lower():
        return f"NAS injoignable à l'adresse {target.host} (allumé ? même réseau ? partage réseau activé ?)."
    return f"Copie vers le NAS impossible : {type(exc).__name__}."


@dataclass(slots=True)
class SmbTarget:
    host: str
    share: str
    path: str = ""
    username: str | None = None
    password: str | None = field(default=None, repr=False)
    port: int = 445
    timeout: int = 20
    # Module ``smbclient`` (remplacé en test).
    client: Any = None
    _cache: dict = field(default_factory=dict, repr=False)

    def __post_init__(self) -> None:
        if self.client is None:
            import smbclient

            self.client = smbclient

    @property
    def label(self) -> str:
        parts = [self.host, self.share, *[part for part in self.path.split("\\") if part]]
        return "\\\\" + "\\".join(parts)

    def _unc(self, name: str | None = None) -> str:
        return self.label + (f"\\{name}" if name else "")

    def _options(self) -> dict:
        return {
            "username": self.username or None,
            "password": self.password or None,
            "port": self.port,
            "connection_timeout": self.timeout,
            "connection_cache": self._cache,
        }

    def _call(self, action, *args, **kwargs):
        try:
            return action(*args, **kwargs, **self._options())
        except BackupExportError:
            raise
        except Exception as exc:  # noqa: BLE001  (toutes les erreurs SMB deviennent un message lisible)
            raise BackupExportError(_smb_message(exc, self)) from exc

    def _ensure_folder(self) -> None:
        if self.path:
            self._call(self.client.makedirs, self._unc(), exist_ok=True)

    def check(self) -> None:
        """Crée le dossier s'il manque, puis écrit et efface un petit fichier."""

        self._ensure_folder()
        probe = self._unc(TEST_FILE)
        try:
            with self._call(self.client.open_file, probe, mode="wb") as handle:
                handle.write(b"OpenCoach")
        except BackupExportError:
            raise
        except Exception as exc:  # noqa: BLE001
            raise BackupExportError(_smb_message(exc, self)) from exc
        self._call(self.client.remove, probe)

    def upload(self, archive: Path) -> None:
        self._ensure_folder()
        destination = self._unc(archive.name)
        temporary = self._unc(f".{archive.name}.partiel")
        try:
            with archive.open("rb") as source, self._call(self.client.open_file, temporary, mode="wb") as target:
                while chunk := source.read(_CHUNK):
                    target.write(chunk)
            size = self._call(self.client.stat, temporary).st_size
            if size != archive.stat().st_size:
                raise BackupExportError("Copie incomplète : taille différente de l'original.")
            self._call(self.client.replace, temporary, destination)
        except BackupExportError:
            raise
        except Exception as exc:  # noqa: BLE001  (écriture coupée en route)
            raise BackupExportError(_smb_message(exc, self)) from exc
        finally:
            try:
                self.client.remove(temporary, **self._options())
            except Exception:  # noqa: BLE001  (déjà renommé : plus rien à retirer)
                pass
        return None

    def archives(self) -> list[str]:
        return list(self._call(self.client.listdir, self._unc()))

    def remove(self, name: str) -> None:
        self._call(self.client.remove, self._unc(name))

    def close(self) -> None:
        try:
            self.client.reset_connection_cache(fail_on_error=False, connection_cache=self._cache)
        except Exception:  # noqa: BLE001
            pass


# --- Copie et rétention ---


def export_to(
    target: ExportTarget,
    archive: Path,
    *,
    retention_days: int = DEFAULT_RETENTION_DAYS,
    now: datetime | None = None,
) -> BackupExportResult:
    if not archive.is_file():
        raise BackupExportError(f"Sauvegarde introuvable : {archive.name}.")
    try:
        target.check()
        path = target.upload(archive)
        cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=retention_days)
        deleted = 0
        for name in target.archives():
            match = _ARCHIVE.match(name)
            if not match or name == archive.name:
                continue
            created = datetime.strptime(match.group(1), "%Y-%m-%d_%H%M%S").replace(tzinfo=timezone.utc)
            if created < cutoff:
                target.remove(name)
                deleted += 1
    finally:
        target.close()
    return BackupExportResult(destination=target.label, filename=archive.name, deleted=deleted, path=path)


def export_directory() -> Path | None:
    raw = os.environ.get("OPENCOACH_BACKUP_EXPORT_DIR", "").strip()
    return Path(raw).expanduser() if raw else None


def export_retention_days() -> int:
    try:
        return max(1, int(os.environ.get("OPENCOACH_BACKUP_EXPORT_RETENTION_DAYS", DEFAULT_RETENTION_DAYS)))
    except ValueError:
        return DEFAULT_RETENTION_DAYS


def write_export_status(*, status: str, directory: str | None, filename: str | None, error: str | None) -> None:
    EXPORT_STATUS_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "status": status,
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "directory": directory,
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


def run_export(archive: Path, db=None) -> BackupExportResult | None:
    """Copie l'archive si une destination est réglée ; consigne le résultat.

    ``db`` : session pour lire le réglage d'Administration ; sans session (ou
    sans réglage), seule la variable ``OPENCOACH_BACKUP_EXPORT_DIR`` compte.
    """

    from opencoach.services.backup_export_settings import load_destination, load_passphrase

    destination = load_destination(db)
    if destination is None:
        return None
    target, retention_days = destination
    label = target.label
    sealed: Path | None = None
    try:
        passphrase = load_passphrase(db)
        if passphrase:
            from opencoach.backup.encryption import SUFFIX, encrypt_file

            # Chiffrée à côté de l'archive, envoyée puis effacée : la VM garde l'archive en clair.
            sealed = encrypt_file(archive, archive.with_name(archive.name + SUFFIX), passphrase)
        result = export_to(target, sealed or archive, retention_days=retention_days)
    except BackupExportError as exc:
        write_export_status(status="failed", directory=label, filename=(sealed or archive).name, error=str(exc))
        raise
    except Exception as exc:  # noqa: BLE001 - clé changée, disque plein…
        target.close()
        message = f"Chiffrement de la copie impossible : {exc}."
        write_export_status(status="failed", directory=label, filename=archive.name, error=message)
        raise BackupExportError(message) from exc
    finally:
        if sealed is not None:
            sealed.unlink(missing_ok=True)
    write_export_status(status="success", directory=label, filename=result.filename, error=None)
    return result
