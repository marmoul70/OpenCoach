"""Copie des sauvegardes vers un dossier externe (NAS)."""

import os
from datetime import datetime, timezone

import pytest

from opencoach.backup import export as module
from opencoach.backup.export import BackupExportError, FolderTarget, export_to, run_export


def export_backup(archive, directory, **options):
    return export_to(FolderTarget(directory), archive, **options)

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


class FakeSmb:
    """Faux module ``smbclient`` : le partage \\\\nas\\Backups est un dossier local."""

    def __init__(self, root, *, password="bon", reachable=True):
        self.root, self.password, self.reachable = root, password, reachable
        self.calls = []

    def _local(self, unc):
        parts = [part for part in unc.split("\\") if part]
        host, share, rest = parts[0], parts[1], parts[2:]
        if not self.reachable:
            raise ValueError(f"Failed to connect to '{host}:445'")
        if share != "Backups":
            raise OSError("STATUS_BAD_NETWORK_NAME")
        return self.root.joinpath(*rest)

    def _auth(self, kwargs):
        self.calls.append(kwargs.get("username"))
        if kwargs.get("password") != self.password:
            raise RuntimeError("SMBAuthenticationError: STATUS_LOGON_FAILURE")

    def makedirs(self, path, exist_ok=False, **kwargs):
        self._auth(kwargs)
        self._local(path).mkdir(parents=True, exist_ok=exist_ok)

    def open_file(self, path, mode="r", **kwargs):
        self._auth(kwargs)
        return open(self._local(path), mode)

    def stat(self, path, **kwargs):
        self._auth(kwargs)
        return self._local(path).stat()

    def replace(self, src, dst, **kwargs):
        self._auth(kwargs)
        self._local(src).replace(self._local(dst))

    def remove(self, path, **kwargs):
        self._auth(kwargs)
        self._local(path).unlink()

    def listdir(self, path, **kwargs):
        self._auth(kwargs)
        return [item.name for item in self._local(path).iterdir()]

    def reset_connection_cache(self, **_kwargs):
        pass


def _smb(fake, **overrides):
    from opencoach.backup.export import SmbTarget

    options = {"host": "192.168.1.20", "share": "Backups", "path": "OpenCoach\\VM", "username": "athlete", "password": "bon", "client": fake}
    options.update(overrides)
    return SmbTarget(**options)


def test_copie_vers_le_partage_du_nas(tmp_path):
    from opencoach.backup.export import export_to

    nas = tmp_path / "nas"
    nas.mkdir()
    fake = FakeSmb(nas)
    target = _smb(fake)
    assert target.label == "\\\\192.168.1.20\\Backups\\OpenCoach\\VM"
    target.check()  # dossier créé, petit fichier écrit puis effacé
    folder = nas / "OpenCoach" / "VM"
    assert folder.is_dir() and list(folder.iterdir()) == []

    _archive(folder, "opencoach-2026-10-01_033000.zip")
    _archive(folder, "photos.zip")
    source = tmp_path / "local"
    source.mkdir()
    result = export_to(target, _archive(source, content=b"y" * 3000), retention_days=30, now=NOW)
    assert result.filename == "opencoach-2026-12-09_033000.zip" and result.deleted == 1
    assert (folder / result.filename).read_bytes() == b"y" * 3000
    assert sorted(item.name for item in folder.iterdir()) == ["opencoach-2026-12-09_033000.zip", "photos.zip"]


@pytest.mark.parametrize(
    ("fake_options", "target_options", "message"),
    [
        ({"reachable": False}, {}, "NAS injoignable à l'adresse 192.168.1.20"),
        ({}, {"password": "faux"}, "refuse l'identifiant ou le mot de passe"),
        ({}, {"share": "Autre"}, "Le partage « Autre » n'existe pas"),
    ],
)
def test_erreurs_du_nas_dites_simplement(tmp_path, fake_options, target_options, message):
    fake = FakeSmb(tmp_path, **fake_options)
    with pytest.raises(BackupExportError, match=message) as error:
        _smb(fake, **target_options).check()
    assert "faux" not in str(error.value) and "bon" not in str(error.value)


def _api(tmp_path, monkeypatch, fake):
    from cryptography.fernet import Fernet
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from sqlalchemy.pool import StaticPool

    from opencoach.api import backups as api
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import require_admin
    from opencoach.database.base import Base
    from opencoach.database.session import get_db

    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    monkeypatch.delenv("OPENCOACH_BACKUP_EXPORT_DIR", raising=False)
    monkeypatch.setattr(module, "EXPORT_STATUS_PATH", tmp_path / "export-status.json")
    monkeypatch.setattr(module.SmbTarget, "__post_init__", lambda self: setattr(self, "client", self.client or fake))
    archive = _archive(tmp_path)

    class FakeService:
        def list_backups(self):
            return [type("B", (), {"path": archive})()]

    monkeypatch.setattr(api, "_service", lambda: FakeService())
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    app = create_app()
    app.dependency_overrides[require_admin] = lambda: None
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app), db, archive


def test_api_reglage_du_nas(tmp_path, monkeypatch):
    nas = tmp_path / "nas"
    nas.mkdir()
    fake = FakeSmb(nas)
    client, db, archive = _api(tmp_path, monkeypatch, fake)

    empty = client.get("/api/backups/export").json()
    assert empty["configured"] is False and empty["settings"] is None
    assert client.post("/api/backups/export").status_code == 409

    payload = {
        "mode": "smb", "smb_host": " smb://192.168.1.20/ ", "smb_share": "Backups", "smb_path": "/OpenCoach/VM/",
        "smb_username": "athlete", "password": "bon", "retention_days": 14,
    }
    assert client.post("/api/backups/export/test", json={**payload, "password": "faux"}).status_code == 502
    tested = client.post("/api/backups/export/test", json=payload)
    assert tested.status_code == 200 and tested.json()["destination"] == "\\\\192.168.1.20\\Backups\\OpenCoach\\VM"
    assert client.get("/api/backups/export").json()["configured"] is False  # tester n'enregistre rien

    saved = client.put("/api/backups/export/settings", json=payload).json()
    assert saved["configured"] is True and saved["source"] == "settings" and saved["retention_days"] == 14
    settings = saved["settings"]
    assert settings["smb_host"] == "192.168.1.20" and settings["smb_path"] == "OpenCoach/VM"
    assert settings["has_password"] is True and "password" not in settings
    from opencoach.database.models import BackupExportSettings
    assert b"bon" not in db.get(BackupExportSettings, 1).encrypted_password  # chiffré

    # Mot de passe laissé vide : gardé pour le même NAS et le même identifiant.
    kept = client.put("/api/backups/export/settings", json={**payload, "password": ""}).json()
    assert kept["settings"]["has_password"] is True
    copied = client.post("/api/backups/export")
    assert copied.status_code == 202, copied.text
    assert copied.json()["status"] == "done"
    assert (nas / "OpenCoach" / "VM" / archive.name).exists()
    assert client.get("/api/backups/export").json()["last"]["status"] == "success"

    # Autre identifiant sans mot de passe : l'ancien n'est pas envoyé.
    other = client.put("/api/backups/export/settings", json={**payload, "smb_username": "autre", "password": ""}).json()
    assert other["settings"]["has_password"] is False

    # Copie coupée : plus rien n'est envoyé au NAS.
    off = client.put("/api/backups/export/settings", json={**payload, "enabled": False}).json()
    assert off["configured"] is False and off["settings"]["enabled"] is False
    assert client.post("/api/backups/export").status_code == 409

    bad = client.put("/api/backups/export/settings", json={**payload, "smb_path": "../etc"})
    assert bad.status_code == 422
    assert client.put("/api/backups/export/settings", json={"mode": "folder", "folder_path": "relatif"}).status_code == 422


def test_api_dossier_de_la_vm_et_ancienne_variable(tmp_path, monkeypatch):
    client, _db, archive = _api(tmp_path, monkeypatch, FakeSmb(tmp_path))
    nas = tmp_path / "monte"
    nas.mkdir()
    monkeypatch.setenv("OPENCOACH_BACKUP_EXPORT_DIR", str(nas))
    state = client.get("/api/backups/export").json()
    assert state["configured"] is True and state["source"] == "env" and state["directory"] == str(nas)
    assert client.post("/api/backups/export").json()["status"] == "done"
    assert os.path.exists(nas / archive.name)

    other = tmp_path / "autre"
    other.mkdir()
    saved = client.put("/api/backups/export/settings", json={"mode": "folder", "folder_path": str(other)}).json()
    assert saved["source"] == "settings" and saved["directory"] == str(other)  # le réglage passe avant le .env
    assert client.post("/api/backups/export").json()["result"]["directory"] == str(other)


def test_adresse_et_partage_colles_depuis_le_nas():
    from opencoach.services.backup_export_settings import _host_of, _share_of

    url = "http://192.168.1.20/modules/files/#/files/Volume/Backup/opencoach-backup"
    assert _host_of(url) == "192.168.1.20"
    assert _host_of(" smb://nas.local/partage ") == "nas.local"
    assert _host_of("192.168.1.20") == "192.168.1.20"
    assert _share_of(url) == "opencoach-backup"
    assert _share_of("Volume/Backup/opencoach-backup") == "opencoach-backup"
    assert _share_of("\\\\192.168.1.20\\opencoach-backup") == "opencoach-backup"
    assert _share_of(" Backups ") == "Backups"


def test_connexion_invitee_expliquee():
    from opencoach.backup.export import SmbTarget, _smb_message

    target = SmbTarget(host="192.168.1.20", share="Backups", client=object())
    error = Exception("SMB encryption or signing was required but session was authenticated as a guest")
    assert "utilisateur du NAS" in _smb_message(error, target)


def test_copie_de_la_nuit_chiffree(tmp_path, monkeypatch):
    from opencoach.backup.encryption import decrypt_bytes

    PHRASE = "cheval agrafe batterie correcte"
    client, db, archive = _api(tmp_path, monkeypatch, FakeSmb(tmp_path))
    nas = tmp_path / "monte"
    nas.mkdir()
    assert client.put("/api/backups/export/encryption", json={"passphrase": PHRASE}).status_code == 422  # pas de NAS réglé
    client.put("/api/backups/export/settings", json={"mode": "folder", "folder_path": str(nas)})
    assert client.put("/api/backups/export/encryption", json={"passphrase": "court"}).status_code == 422
    state = client.put("/api/backups/export/encryption", json={"passphrase": PHRASE}).json()
    assert state["settings"]["encrypted"] is True
    assert PHRASE not in client.get("/api/backups/export").text

    copied = client.post("/api/backups/export")
    assert copied.status_code == 202 and copied.json()["status"] == "done"
    names = sorted(path.name for path in nas.iterdir())
    assert names == [archive.name + ".enc"]
    assert decrypt_bytes((nas / names[0]).read_bytes(), PHRASE) == archive.read_bytes()
    # La VM garde l'archive en clair, sans copie chiffrée qui traîne.
    assert archive.exists() and not list(archive.parent.glob("*.enc"))

    off = client.delete("/api/backups/export/encryption").json()
    assert off["settings"]["encrypted"] is False
    client.post("/api/backups/export")
    assert (nas / archive.name).exists()
