"""Vérification d'une sauvegarde juste après sa création.

L'archive est relue comme le ferait une restauration : ZIP intact, manifeste
lisible, base SQLite saine (``PRAGMA integrity_check``) et tables principales
présentes. Rien n'est écrit ailleurs qu'un dossier temporaire effacé aussitôt.
"""

from __future__ import annotations

import json
import shutil
import sqlite3
import tempfile
import zipfile
from dataclasses import dataclass
from pathlib import Path

# Tables sans lesquelles une restauration ne servirait à rien.
REQUIRED_TABLES = ("users", "athlete_profiles", "activities", "training_sessions", "alembic_version")


class BackupVerificationError(RuntimeError):
    """La sauvegarde ne se relit pas."""


@dataclass(frozen=True, slots=True)
class VerifiedBackup:
    tables: int
    activities: int


def verify_backup(path: Path) -> VerifiedBackup:
    try:
        with zipfile.ZipFile(path) as archive:
            broken = archive.testzip()
            if broken is not None:
                raise BackupVerificationError(f"fichier abîmé dans l'archive ({broken})")
            names = set(archive.namelist())
            if "manifest.json" not in names:
                raise BackupVerificationError("manifeste absent")
            manifest = json.loads(archive.read("manifest.json"))
            if not isinstance(manifest, dict):
                raise BackupVerificationError("manifeste illisible")
            database_name = str(manifest.get("database") or "opencoach.db")
            if database_name not in names:
                raise BackupVerificationError("base absente de l'archive")
            with tempfile.TemporaryDirectory(prefix="opencoach-verify-") as raw:
                database = Path(raw) / "opencoach.db"
                # Copie en flux : la base fait près de 100 Mo, inutile de la garder en mémoire.
                with archive.open(database_name) as source, database.open("wb") as target:
                    shutil.copyfileobj(source, target, 1024 * 1024)
                return _check_database(database)
    except zipfile.BadZipFile as exc:
        raise BackupVerificationError("archive ZIP illisible") from exc
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise BackupVerificationError("manifeste illisible") from exc


def _check_database(path: Path) -> VerifiedBackup:
    connection = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        result = connection.execute("PRAGMA integrity_check").fetchone()
        if result is None or result[0] != "ok":
            raise BackupVerificationError("base SQLite corrompue")
        tables = {row[0] for row in connection.execute("select name from sqlite_master where type = 'table'")}
        missing = [name for name in REQUIRED_TABLES if name not in tables]
        if missing:
            raise BackupVerificationError(f"tables manquantes : {', '.join(missing)}")
        activities = connection.execute("select count(*) from activities").fetchone()[0]
        return VerifiedBackup(tables=len(tables), activities=int(activities))
    except sqlite3.DatabaseError as exc:
        raise BackupVerificationError("base SQLite illisible") from exc
    finally:
        connection.close()
