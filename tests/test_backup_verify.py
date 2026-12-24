import json
import sqlite3
import zipfile

import pytest

from opencoach.backup.verify import BackupVerificationError, verify_backup


def _archive(tmp_path, *, database: bytes | None = None, tables=("users", "athlete_profiles", "activities", "training_sessions", "alembic_version")):
    db_path = tmp_path / "source.db"
    connection = sqlite3.connect(db_path)
    for name in tables:
        connection.execute(f"create table {name} (id integer)")
    connection.execute("insert into activities values (1)") if "activities" in tables else None
    connection.commit()
    connection.close()
    archive = tmp_path / "opencoach-test.zip"
    with zipfile.ZipFile(archive, "w") as zipped:
        zipped.writestr("opencoach.db", database if database is not None else db_path.read_bytes())
        zipped.writestr("manifest.json", json.dumps({"format_version": 2, "database": "opencoach.db"}))
    return archive


def test_sauvegarde_saine(tmp_path):
    result = verify_backup(_archive(tmp_path))
    assert result.activities == 1 and result.tables == 5


def test_base_illisible(tmp_path):
    with pytest.raises(BackupVerificationError, match="illisible|corrompue"):
        verify_backup(_archive(tmp_path, database=b"pas une base" * 100))


def test_tables_manquantes(tmp_path):
    with pytest.raises(BackupVerificationError, match="tables manquantes"):
        verify_backup(_archive(tmp_path, tables=("users",)))


def test_archive_abimee(tmp_path):
    archive = tmp_path / "opencoach-x.zip"
    archive.write_bytes(b"PK pas un zip")
    with pytest.raises(BackupVerificationError, match="ZIP"):
        verify_backup(archive)


def test_vraie_sauvegarde_du_service(tmp_path, monkeypatch):
    from opencoach.backup import BackupService
    from opencoach.backup import service as backup_service

    monkeypatch.setattr(backup_service, "PROJECT_ROOT", tmp_path / "vide")

    source = tmp_path / "base.db"
    connection = sqlite3.connect(source)
    for name in ("users", "athlete_profiles", "activities", "training_sessions", "alembic_version"):
        connection.execute(f"create table {name} (id integer)")
    connection.commit()
    connection.close()
    service = BackupService(backup_directory=tmp_path / "backups", database_url=f"sqlite:///{source}")
    assert verify_backup(service.create_backup().path).activities == 0


def test_manifeste_qui_n_est_pas_un_objet(tmp_path):
    import zipfile

    import pytest

    from opencoach.backup.verify import BackupVerificationError, verify_backup

    path = tmp_path / "opencoach-x.zip"
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("manifest.json", "[1, 2]")
    with pytest.raises(BackupVerificationError, match="manifeste illisible"):
        verify_backup(path)
