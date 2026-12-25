from __future__ import annotations

import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import threading
import zipfile

from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.engine import make_url

from opencoach.database.session import (
    CODE_ROOT,
    DATABASE_URL,
    PROJECT_ROOT,
)

from .service import (
    BACKUP_FORMAT_VERSION,
    BackupInfo,
    BackupService,
)


MAX_BACKUP_SIZE_BYTES = (
    100
    * 1024
    * 1024
)


_RESTORE_LOCK = threading.Lock()

MIGRATIONS_DIRECTORY = Path(__file__).resolve().parents[1] / "database" / "migrations"

# Une mise à niveau doit finir avant que nginx n'abandonne la requête (270 s).
UPGRADE_TIMEOUT_SECONDS = 240


def is_older_revision(imported_revision: str, target_revision: str) -> bool:
    """Vrai si ``imported_revision`` précède ``target_revision`` dans les migrations connues."""

    from alembic.script import ScriptDirectory

    script = ScriptDirectory(str(MIGRATIONS_DIRECTORY))
    try:
        if script.get_revision(imported_revision) is None:
            return False
        # Échoue si la révision importée n'est pas un ancêtre de la cible.
        list(script.iterate_revisions(target_revision, imported_revision))
    except Exception:  # noqa: BLE001 - révision inconnue ou d'une autre branche
        return False
    return True


def upgrade_imported_database(path: Path, *, imported_revision: str, target_revision: str) -> None:
    """Applique les migrations manquantes à la copie temporaire d'une sauvegarde."""

    if not is_older_revision(imported_revision, target_revision):
        raise ValueError(
            "Cette sauvegarde vient d'une version plus récente d'OpenCoach "
            f"(base {imported_revision}). Mets d'abord OpenCoach à jour, puis recommence."
        )
    environment = {**os.environ, "OPENCOACH_DATABASE_URL": f"sqlite:///{path}"}
    try:
        completed = subprocess.run(
            [sys.executable, "-m", "alembic", "-c", str(CODE_ROOT / "alembic.ini"), "upgrade", target_revision],
            cwd=CODE_ROOT,
            env=environment,
            capture_output=True,
            text=True,
            timeout=UPGRADE_TIMEOUT_SECONDS,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise ValueError("La mise à niveau de la sauvegarde prend trop de temps.") from exc
    if completed.returncode != 0:
        lines = [line for line in (completed.stderr or "").splitlines() if line.strip()]
        raise ValueError(
            "La mise à niveau de la sauvegarde a échoué"
            + (f" : {lines[-1][:200]}" if lines else ".")
        )


@dataclass(
    frozen=True,
    slots=True,
)
class BackupRestoreResult:
    """Résultat d'une restauration OpenCoach."""

    safety_backup: BackupInfo
    imported_revision: str
    environment_restored: bool = False


class BackupRestoreService:
    """Validation et restauration sécurisée d'un backup."""

    def __init__(
        self,
        *,
        backup_service: BackupService | None = None,
        database_url: str = DATABASE_URL,
    ) -> None:
        self.backup_service = (
            backup_service
            or BackupService()
        )

        self.database_url = (
            database_url
        )


    def restore_archive_bytes(
        self,
        archive_bytes: bytes,
        *,
        restore_environment: bool = True,
    ) -> BackupRestoreResult:
        if not _RESTORE_LOCK.acquire(
            blocking=False
        ):
            raise RuntimeError(
                "Une restauration OpenCoach "
                "est déjà en cours."
            )

        try:
            return self._restore_archive_bytes_locked(
                archive_bytes,
                restore_environment=restore_environment,
            )

        finally:
            _RESTORE_LOCK.release()


    def _restore_archive_bytes_locked(
        self,
        archive_bytes: bytes,
        *,
        restore_environment: bool = True,
    ) -> BackupRestoreResult:
        if not archive_bytes:
            raise ValueError(
                "La sauvegarde importée est vide."
            )

        if (
            len(archive_bytes)
            > MAX_BACKUP_SIZE_BYTES
        ):
            raise ValueError(
                "La sauvegarde dépasse "
                "la limite de 100 Mo."
            )

        with tempfile.TemporaryDirectory() as raw_tmp:
            directory = Path(
                raw_tmp
            )

            archive_path = (
                directory
                / "backup.zip"
            )

            archive_path.write_bytes(
                archive_bytes
            )

            imported_database = directory / "opencoach-import.db"
            imported_environment = directory / "imported.env"

            has_environment = self._extract_and_validate_archive(
                archive_path=archive_path,
                database_path=imported_database,
                environment_path=imported_environment,
            )
            has_environment = has_environment and restore_environment

            self._validate_sqlite_database(
                imported_database
            )

            active_database = (
                self._database_path()
            )

            imported_revision = (
                self._alembic_revision(
                    imported_database
                )
            )

            current_revision = (
                self._alembic_revision(
                    active_database
                )
            )

            if imported_revision != current_revision:
                # Sauvegarde d'une version plus ancienne : sa copie temporaire est
                # mise à niveau avant d'être mise en place (réinstallation facile).
                upgrade_imported_database(
                    imported_database,
                    imported_revision=imported_revision,
                    target_revision=current_revision,
                )

            safety_backup = (
                self.backup_service
                .create_backup()
            )

            try:
                self._restore_sqlite_database(
                    source_path=imported_database,
                    destination_path=active_database,
                )

                self._validate_sqlite_database(active_database)

                if has_environment:
                    target_environment = PROJECT_ROOT / ".env"
                    staged_environment = target_environment.with_suffix(".env.restore")
                    environment_content = imported_environment.read_text(encoding="utf-8").splitlines()
                    active_database_url = os.environ.get("OPENCOACH_DATABASE_URL")
                    if active_database_url:
                        environment_content = [
                            line for line in environment_content
                            if not line.startswith("OPENCOACH_DATABASE_URL=")
                        ]
                        environment_content.append(f"OPENCOACH_DATABASE_URL={active_database_url}")
                    staged_environment.write_text("\n".join(environment_content) + "\n", encoding="utf-8")
                    os.chmod(staged_environment, 0o600)
                    os.replace(staged_environment, target_environment)

            except Exception as restore_error:
                try:
                    self._rollback_from_backup(
                        backup_path=(
                            safety_backup.path
                        ),
                        destination_path=(
                            active_database
                        ),
                    )

                    self._validate_sqlite_database(
                        active_database
                    )

                except Exception as rollback_error:
                    raise RuntimeError(
                        "La restauration a échoué "
                        "ET le rollback automatique "
                        "de la base précédente a échoué. "
                        "La sauvegarde de sécurité est : "
                        f"{safety_backup.filename}"
                    ) from rollback_error

                raise RuntimeError(
                    "La restauration a échoué. "
                    "La base précédente a été "
                    "restaurée automatiquement. "
                    "Sauvegarde de sécurité : "
                    f"{safety_backup.filename}"
                ) from restore_error

            return BackupRestoreResult(
                safety_backup=(
                    safety_backup
                ),
                imported_revision=imported_revision,
                environment_restored=has_environment,
            )


    def restore_existing_backup(
        self,
        filename: str,
        *,
        restore_environment: bool = True,
    ) -> BackupRestoreResult:
        path = (
            self.backup_service
            .get_backup_path(
                filename
            )
        )

        return self.restore_archive_bytes(
            path.read_bytes(),
            restore_environment=restore_environment,
        )


    def _rollback_from_backup(
        self,
        *,
        backup_path: Path,
        destination_path: Path,
    ) -> None:
        """Restaure la DB précédant une restauration échouée."""

        with tempfile.TemporaryDirectory() as raw_tmp:
            directory = Path(
                raw_tmp
            )

            rollback_database = (
                directory
                / "rollback.db"
            )

            self._extract_and_validate_archive(
                archive_path=backup_path,
                database_path=rollback_database,
            )

            self._validate_sqlite_database(
                rollback_database
            )

            self._restore_sqlite_database(
                source_path=rollback_database,
                destination_path=destination_path,
            )


    def _extract_and_validate_archive(
        self,
        *,
        archive_path: Path,
        database_path: Path,
        environment_path: Path | None = None,
    ) -> bool:
        try:
            with zipfile.ZipFile(
                archive_path,
                mode="r",
            ) as archive:
                entries = archive.infolist()
                names = [entry.filename for entry in entries]
                if len(names) != len(set(names)):
                    raise ValueError("Archive OpenCoach invalide : entrées ZIP dupliquées.")

                allowed = {"opencoach.db", "manifest.json", ".env"}
                if any(entry.is_dir() for entry in entries):
                    raise ValueError("Archive OpenCoach invalide : dossier inattendu.")
                if sum(entry.file_size for entry in entries) > 500 * 1024 * 1024:
                    raise ValueError("Le contenu décompressé dépasse la limite de 500 Mo.")
                if any(entry.filename == "manifest.json" and entry.file_size > 1024 * 1024 for entry in entries):
                    raise ValueError("Le manifest dépasse la taille autorisée.")
                if any(entry.filename == ".env" and entry.file_size > 1024 * 1024 for entry in entries):
                    raise ValueError("Le fichier .env dépasse la taille autorisée.")
                if not set(names).issubset(allowed):
                    raise ValueError("Archive OpenCoach invalide : fichier inattendu.")

                expected = {"opencoach.db", "manifest.json"}

                if not expected.issubset(
                    names
                ):
                    raise ValueError(
                        "Archive OpenCoach invalide : "
                        "opencoach.db ou "
                        "manifest.json absent."
                    )

                manifest_bytes = (
                    archive.read(
                        "manifest.json"
                    )
                )

                try:
                    manifest = json.loads(
                        manifest_bytes.decode(
                            "utf-8"
                        )
                    )

                except (
                    UnicodeDecodeError,
                    json.JSONDecodeError,
                ) as exc:
                    raise ValueError(
                        "Le manifest de sauvegarde "
                        "est invalide."
                    ) from exc

                if not isinstance(manifest, dict):
                    raise ValueError("Le manifest de sauvegarde est invalide.")

                if (
                    manifest.get(
                        "application"
                    )
                    != "OpenCoach"
                ):
                    raise ValueError(
                        "Cette archive n'est pas "
                        "une sauvegarde OpenCoach."
                    )

                if manifest.get("format_version") not in (1, BACKUP_FORMAT_VERSION):
                    raise ValueError(
                        "Version du format de "
                        "sauvegarde incompatible."
                    )

                database_path.write_bytes(archive.read("opencoach.db"))

                environment_member = manifest.get("environment")
                has_environment = environment_member == ".env" and ".env" in names
                if environment_member not in (None, ".env"):
                    raise ValueError("Le chemin du fichier d'environnement est invalide.")
                if has_environment and environment_path is not None:
                    environment_path.write_bytes(archive.read(".env"))
                    if environment_path.stat().st_size > 1024 * 1024:
                        raise ValueError("Le fichier .env dépasse la taille autorisée.")

                return has_environment

        except zipfile.BadZipFile as exc:
            raise ValueError(
                "Le fichier fourni n'est "
                "pas un ZIP valide."
            ) from exc


    def _database_path(
        self,
    ) -> Path:
        url = make_url(
            self.database_url
        )

        if (
            url.get_backend_name()
            != "sqlite"
        ):
            raise RuntimeError(
                "La restauration automatique "
                "nécessite actuellement SQLite."
            )

        database = url.database

        if (
            database is None
            or database == ":memory:"
        ):
            raise RuntimeError(
                "La base SQLite active "
                "n'est pas un fichier."
            )

        path = Path(
            database
        )

        if not path.is_file():
            raise FileNotFoundError(
                path
            )

        return path


    @staticmethod
    def _validate_sqlite_database(
        path: Path,
    ) -> None:
        connection = sqlite3.connect(
            f"file:{path}?mode=ro",
            uri=True,
        )

        try:
            result = connection.execute(
                "PRAGMA integrity_check"
            ).fetchone()

            if (
                result is None
                or result[0] != "ok"
            ):
                raise ValueError(
                    "La base SQLite est "
                    "corrompue."
                )

            violations = (
                connection.execute(
                    "PRAGMA foreign_key_check"
                ).fetchall()
            )

            if violations:
                raise ValueError(
                    "La base contient des "
                    "violations de clés étrangères."
                )

        finally:
            connection.close()


    @staticmethod
    def _alembic_revision(
        path: Path,
    ) -> str:
        connection = sqlite3.connect(
            f"file:{path}?mode=ro",
            uri=True,
        )

        try:
            try:
                row = connection.execute(
                    """
                    SELECT version_num
                    FROM alembic_version
                    LIMIT 1
                    """
                ).fetchone()

            except sqlite3.DatabaseError as exc:
                raise ValueError(
                    "Version Alembic "
                    "introuvable."
                ) from exc

        finally:
            connection.close()

        if row is None:
            raise ValueError(
                "Version Alembic introuvable."
            )

        return str(
            row[0]
        )


    @staticmethod
    def _restore_sqlite_database(
        *,
        source_path: Path,
        destination_path: Path,
    ) -> None:
        source = sqlite3.connect(
            f"file:{source_path}?mode=ro",
            uri=True,
        )

        destination = sqlite3.connect(
            destination_path,
            timeout=30,
        )

        try:
            source.backup(
                destination
            )

            destination.commit()

        except sqlite3.DatabaseError as exc:
            raise RuntimeError(
                "Impossible de restaurer "
                "la base OpenCoach."
            ) from exc

        finally:
            destination.close()
            source.close()
