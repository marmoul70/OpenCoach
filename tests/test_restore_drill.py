"""Exercice de restauration : l'archive est remise pour de vrai dans un dossier temporaire."""

import json
import sqlite3
import uuid
import zipfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text

import opencoach.database.models  # noqa: F401
from opencoach.backup import drill
from opencoach.database.base import Base


def _value(column, index):
    kind = column.type
    try:
        python_type = kind.python_type
    except NotImplementedError:
        python_type = str
    if python_type is uuid.UUID:
        return uuid.uuid4()
    if python_type is bool:
        return False
    if python_type is int:
        return index + 1
    if python_type is float:
        return float(index + 1)
    if python_type is datetime:
        return datetime(2026, 12, 1, 10, 0)
    if python_type is date:
        return date(2026, 12, 1)
    if python_type is bytes:
        return b"x"
    if python_type in (dict, list):
        return {}
    return f"{column.name}-{index}"


def _fill(engine, table_name: str, count: int) -> None:
    table = Base.metadata.tables[table_name]
    rows = []
    for index in range(count):
        rows.append({
            column.name: _value(column, index)
            for column in table.columns
            if (not column.nullable or column.primary_key) and column.default is None and column.server_default is None
            and not (column.primary_key and column.autoincrement is True)
        })
    if rows:
        with engine.begin() as connection:
            connection.execute(text("pragma foreign_keys = off"))
            connection.execute(table.insert(), rows)


def _database(path: Path, *, users: int = 1, activities: int = 3, revision: str | None = None) -> Path:
    engine = create_engine(f"sqlite:///{path}")
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(text("create table if not exists alembic_version (version_num varchar(32) not null)"))
        connection.execute(text("insert into alembic_version values (:v)"), {"v": revision or drill._head_revision()})
    _fill(engine, "users", users)
    _fill(engine, "activities", activities)
    engine.dispose()
    return path


def _archive(tmp_path: Path, database: Path) -> Path:
    archive = tmp_path / "opencoach-2026-12-25_023345.zip"
    with zipfile.ZipFile(archive, "w") as target:
        target.writestr("manifest.json", json.dumps({"database": "opencoach.db"}))
        target.write(database, "opencoach.db")
    return archive


def test_restauration_reussie(tmp_path):
    database = _database(tmp_path / "source.db", users=2, activities=5)
    result = drill.run_restore_drill(_archive(tmp_path, database), live_database=database)
    assert result.counts == {"users": 2, "activities": 5, "training_sessions": 0}
    assert result.upgraded is False


def test_base_plus_ancienne_mise_a_niveau(tmp_path):
    database = _database(tmp_path / "source.db", revision="d7f9b1c3e5a8-ancienne")
    calls = []
    result = drill.run_restore_drill(
        _archive(tmp_path, database), live_database=None,
        upgrade=lambda path, imported_revision, target_revision: calls.append(imported_revision),
    )
    assert result.upgraded and calls == ["d7f9b1c3e5a8-ancienne"]


def test_mise_a_niveau_refusee(tmp_path):
    database = _database(tmp_path / "source.db", revision="inconnue")

    def refuse(path, imported_revision, target_revision):
        raise ValueError("Cette sauvegarde vient d'une version plus récente d'OpenCoach")

    with pytest.raises(drill.RestoreDrillError, match="plus récente"):
        drill.run_restore_drill(_archive(tmp_path, database), live_database=None, upgrade=refuse)


def test_sauvegarde_incomplete(tmp_path):
    backup = _database(tmp_path / "backup.db", activities=2)
    live = _database(tmp_path / "live.db", activities=50)
    with pytest.raises(drill.RestoreDrillError, match="activities"):
        drill.run_restore_drill(_archive(tmp_path, backup), live_database=live)


def test_table_qui_ne_se_relit_pas(tmp_path):
    database = _database(tmp_path / "source.db")
    connection = sqlite3.connect(database)
    connection.execute("drop table reminders")
    connection.commit()
    connection.close()
    with pytest.raises(drill.RestoreDrillError, match="reminders"):
        drill.run_restore_drill(_archive(tmp_path, database), live_database=None)


def test_archive_illisible(tmp_path):
    archive = tmp_path / "opencoach-x.zip"
    archive.write_bytes(b"pas un zip")
    with pytest.raises(drill.RestoreDrillError, match="illisible"):
        drill.run_restore_drill(archive, live_database=None)


def test_une_fois_par_semaine(tmp_path, monkeypatch):
    monkeypatch.setattr(drill, "status_path", lambda: tmp_path / "restore-drill.json")
    now = datetime(2026, 12, 25, 3, 40, tzinfo=timezone.utc)
    assert drill.drill_due(None, now)
    assert not drill.drill_due({"status": "success", "executed_at": (now - timedelta(days=3)).isoformat()}, now)
    assert drill.drill_due({"status": "success", "executed_at": (now - timedelta(days=7)).isoformat()}, now)
    assert drill.drill_due({"status": "failed", "executed_at": now.isoformat()}, now)


def test_echec_note_et_signale(tmp_path, monkeypatch):
    monkeypatch.setattr(drill, "status_path", lambda: tmp_path / "restore-drill.json")
    archive = tmp_path / "opencoach-x.zip"
    archive.write_bytes(b"abime")
    messages = []
    assert drill.run_drill_if_due(archive, notify=messages.append) is None
    status = drill.read_drill_status()
    assert status["status"] == "failed" and messages == ["archive illisible"]


def test_succes_note(tmp_path, monkeypatch):
    monkeypatch.setattr(drill, "status_path", lambda: tmp_path / "restore-drill.json")
    database = _database(tmp_path / "source.db")
    monkeypatch.setattr(drill, "live_database_path", lambda: database)
    assert drill.run_drill_if_due(_archive(tmp_path, database)) is not None
    status = drill.read_drill_status()
    assert status["status"] == "success" and status["counts"]["users"] == 1
    # Déjà fait cette semaine : rien.
    assert drill.run_drill_if_due(_archive(tmp_path, database)) is None


def test_base_en_service_jamais_ecrite(tmp_path):
    database = _database(tmp_path / "source.db")
    before = database.read_bytes()
    drill.run_restore_drill(_archive(tmp_path, database), live_database=database)
    assert database.read_bytes() == before
    with create_engine(f"sqlite:///{database}").connect() as connection:
        assert connection.execute(text("select count(*) from users")).scalar() == 1
