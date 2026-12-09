"""Copie des sauvegardes vers un dossier externe (NAS)."""

import os
from datetime import datetime, timezone

import pytest

from opencoach.backup import export as module
from opencoach.backup.export import BackupExportError, export_backup, run_export

NOW = datetime(2026, 12, 9, 3, 30, tzinfo=timezone.utc)


def _archive(folder, name="opencoach-2026-12-09_033000.zip", content=b"zip"):
    path = folder / name
    path.write_bytes(content)
    return path


def test_copie_atomique_et_retention(tmp_path):
    source = tmp_path / "local"
    nas = tmp_path / "nas"
    source.mkdir()
    nas.mkdir()
    old = _archive(nas, "opencoach-2026-10-01_033000.zip")
    recent = _archive(nas, "opencoach-2026-12-01_033000.zip")
    other = _archive(nas, "photos.zip")

    result = export_backup(_archive(source, content=b"x" * 5000), nas, retention_days=30, now=NOW)

    assert result.path == nas / "opencoach-2026-12-09_033000.zip"
    assert result.path.read_bytes() == b"x" * 5000
    assert oct(result.path.stat().st_mode & 0o777) == "0o600"
    assert result.deleted == 1
    assert not old.exists() and recent.exists() and other.exists()
    assert not list(nas.glob(".*partiel"))


def test_dossier_absent_ne_cree_rien(tmp_path):
    archive = _archive(tmp_path)
    missing = tmp_path / "nas-non-monte"
    with pytest.raises(BackupExportError, match="non monté"):
        export_backup(archive, missing)
    assert not missing.exists()


def test_run_export_consigne_le_resultat(tmp_path, monkeypatch):
    monkeypatch.setattr(module, "EXPORT_STATUS_PATH", tmp_path / "export-status.json")
    archive = _archive(tmp_path)

    monkeypatch.delenv("OPENCOACH_BACKUP_EXPORT_DIR", raising=False)
    assert run_export(archive) is None

    monkeypatch.setenv("OPENCOACH_BACKUP_EXPORT_DIR", str(tmp_path / "absent"))
    with pytest.raises(BackupExportError):
        run_export(archive)
    assert module.read_export_status()["status"] == "failed"

    nas = tmp_path / "nas"
    nas.mkdir()
    monkeypatch.setenv("OPENCOACH_BACKUP_EXPORT_DIR", str(nas))
    assert run_export(archive).path.exists()
    status = module.read_export_status()
    assert status["status"] == "success" and status["directory"] == str(nas)


def test_api_export(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from opencoach.api import backups as api
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import require_admin

    monkeypatch.setattr(module, "EXPORT_STATUS_PATH", tmp_path / "export-status.json")
    nas = tmp_path / "nas"
    nas.mkdir()
    archive = _archive(tmp_path)

    class FakeService:
        def list_backups(self):
            return [type("B", (), {"path": archive})()]

    monkeypatch.setattr(api, "_service", lambda: FakeService())
    app = create_app()
    app.dependency_overrides[require_admin] = lambda: None
    client = TestClient(app)

    monkeypatch.delenv("OPENCOACH_BACKUP_EXPORT_DIR", raising=False)
    assert client.get("/api/backups/export").json()["configured"] is False
    assert client.post("/api/backups/export").status_code == 409

    monkeypatch.setenv("OPENCOACH_BACKUP_EXPORT_DIR", str(nas))
    response = client.post("/api/backups/export")
    assert response.status_code == 200
    assert os.path.exists(nas / archive.name)
    assert client.get("/api/backups/export").json()["last"]["status"] == "success"
