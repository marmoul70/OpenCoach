"""Exercice de restauration : une sauvegarde n'est sûre que si on a su la remettre.

Chaque semaine, après la sauvegarde de la nuit, la dernière archive est restaurée
pour de vrai dans un dossier temporaire : base extraite, mise à niveau par les
migrations comme une vraie restauration (`upgrade_imported_database`), puis chaque
table du modèle relue par SQLAlchemy et le nombre de comptes, sorties et séances
comparé à la base en service. Rien n'est écrit ailleurs que ce dossier, effacé
ensuite ; la base en service n'est jamais touchée.
"""

from __future__ import annotations

import json
import shutil
import sqlite3
import tempfile
import time
import zipfile
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import create_engine, select
from sqlalchemy.pool import NullPool

# Une semaine entre deux exercices ; refait la nuit suivante après un échec.
DRILL_EVERY = timedelta(days=7)
COUNTED_TABLES = ("users", "activities", "training_sessions")
# La sauvegarde de 3 h 30 peut précéder de peu quelques sorties synchronisées.
MISSING_ROWS_TOLERANCE = 0.02


class RestoreDrillError(RuntimeError):
    """L'exercice a échoué (message pour l'écran)."""


@dataclass(frozen=True, slots=True)
class DrillResult:
    filename: str
    seconds: float
    upgraded: bool
    counts: dict[str, int]


def status_path() -> Path:
    from opencoach.database.session import PROJECT_ROOT

    return PROJECT_ROOT / "data" / "backups" / "restore-drill.json"


def read_drill_status() -> dict | None:
    try:
        return json.loads(status_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def write_drill_status(*, status: str, result: DrillResult | None = None, filename: str | None = None, error: str | None = None) -> None:
    path = status_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    payload: dict = {
        "status": status,
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "filename": result.filename if result else filename,
        "error": error,
    }
    if result is not None:
        payload.update({"seconds": round(result.seconds, 1), "upgraded": result.upgraded, "counts": result.counts})
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(path)


def drill_due(status: dict | None, now: datetime | None = None) -> bool:
    if not status or status.get("status") != "success":
        return True
    try:
        last = datetime.fromisoformat(str(status["executed_at"]))
    except (KeyError, ValueError):
        return True
    if last.tzinfo is None:
        last = last.replace(tzinfo=timezone.utc)
    return (now or datetime.now(timezone.utc)) - last >= DRILL_EVERY - timedelta(hours=2)


def _head_revision() -> str:
    from alembic.script import ScriptDirectory

    from opencoach.backup.restore import MIGRATIONS_DIRECTORY

    head = ScriptDirectory(str(MIGRATIONS_DIRECTORY)).get_current_head()
    if head is None:
        raise RestoreDrillError("migrations introuvables")
    return head


def _counts(path: Path) -> dict[str, int]:
    connection = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        return {table: int(connection.execute(f"select count(*) from {table}").fetchone()[0]) for table in COUNTED_TABLES}  # noqa: S608 - noms fixes
    finally:
        connection.close()


def _revision(path: Path) -> str:
    connection = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        row = connection.execute("select version_num from alembic_version").fetchone()
    except sqlite3.DatabaseError as exc:
        raise RestoreDrillError("version de la base illisible") from exc
    finally:
        connection.close()
    if not row:
        raise RestoreDrillError("version de la base absente")
    return str(row[0])


def _read_every_table(path: Path) -> None:
    """Chaque table du modèle se relit avec les colonnes que le code attend."""

    import opencoach.database.models  # noqa: F401 - remplit les métadonnées
    from opencoach.database.base import Base

    engine = create_engine(f"sqlite:///{path}", poolclass=NullPool)
    try:
        with engine.connect() as connection:
            for table in Base.metadata.sorted_tables:
                try:
                    connection.execute(select(table).limit(1)).all()
                except Exception as exc:  # noqa: BLE001 - message d'écran
                    raise RestoreDrillError(f"table « {table.name} » illisible après restauration") from exc
    finally:
        engine.dispose()


def run_restore_drill(archive: Path, *, live_database: Path | None, upgrade=None) -> DrillResult:
    """Restaure ``archive`` dans un dossier temporaire et vérifie qu'OpenCoach saurait s'en servir."""

    from opencoach.backup.restore import upgrade_imported_database

    upgrade = upgrade or upgrade_imported_database
    started = time.monotonic()
    try:
        with zipfile.ZipFile(archive) as source:
            manifest = json.loads(source.read("manifest.json"))
            name = str(manifest.get("database") or "opencoach.db") if isinstance(manifest, dict) else "opencoach.db"
            with tempfile.TemporaryDirectory(prefix="opencoach-drill-") as raw:
                database = Path(raw) / "opencoach.db"
                with source.open(name) as data, database.open("wb") as target:
                    shutil.copyfileobj(data, target, 1024 * 1024)
                revision, head = _revision(database), _head_revision()
                upgraded = revision != head
                if upgraded:
                    try:
                        upgrade(database, imported_revision=revision, target_revision=head)
                    except ValueError as exc:
                        raise RestoreDrillError(str(exc)) from exc
                _read_every_table(database)
                counts = _counts(database)
    except (zipfile.BadZipFile, KeyError, json.JSONDecodeError) as exc:
        raise RestoreDrillError("archive illisible") from exc
    if counts["users"] == 0:
        raise RestoreDrillError("aucun compte dans la sauvegarde")
    if live_database is not None and live_database.exists():
        live = _counts(live_database)
        for table in COUNTED_TABLES:
            if counts[table] < live[table] * (1 - MISSING_ROWS_TOLERANCE) - 1:
                raise RestoreDrillError(
                    f"la sauvegarde a {counts[table]} lignes dans « {table} », la base en service {live[table]}"
                )
    return DrillResult(filename=archive.name, seconds=time.monotonic() - started, upgraded=upgraded, counts=counts)


def live_database_path() -> Path | None:
    from sqlalchemy.engine import make_url

    from opencoach.database.session import DATABASE_URL

    url = make_url(DATABASE_URL)
    return Path(url.database) if url.get_backend_name() == "sqlite" and url.database else None


def run_drill_if_due(archive: Path, *, notify=None) -> DrillResult | None:
    """Appelé après la sauvegarde de la nuit ; jamais bloquant."""

    if not drill_due(read_drill_status()):
        return None
    try:
        result = run_restore_drill(archive, live_database=live_database_path())
    except Exception as exc:  # noqa: BLE001 - tout échec est un échec de l'exercice
        message = str(exc) if isinstance(exc, RestoreDrillError) else f"erreur inattendue ({type(exc).__name__})"
        write_drill_status(status="failed", filename=archive.name, error=message)
        if notify is not None:
            notify(message)
        return None
    write_drill_status(status="success", result=result)
    return result
