"""Code et données séparés : une version figée lit ses données dans OPENCOACH_HOME."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from opencoach.environment import home_root, project_root


def test_sans_opencoach_home_les_donnees_sont_a_cote_du_code(monkeypatch):
    monkeypatch.delenv("OPENCOACH_HOME", raising=False)
    assert home_root() == project_root()
    assert (project_root() / "VERSION").is_file()


def test_opencoach_home_designe_le_dossier_des_donnees(monkeypatch, tmp_path):
    monkeypatch.setenv("OPENCOACH_HOME", str(tmp_path))
    assert home_root() == tmp_path.resolve()


def test_les_chemins_de_donnees_suivent_opencoach_home(tmp_path):
    (tmp_path / ".env").write_text("OPENCOACH_TEST_MARQUEUR=lu-dans-home\n", encoding="utf-8")
    environment = {
        key: value
        for key, value in os.environ.items()
        if key not in {"OPENCOACH_DATABASE_URL", "OPENCOACH_HOME"}
    }
    environment["OPENCOACH_HOME"] = str(tmp_path)
    script = """
import json, os
from opencoach.database.session import CODE_ROOT, DEFAULT_DATABASE_PATH
from opencoach.services.server_health_alerts import STATE_PATH
from opencoach.backup.service import DEFAULT_BACKUP_DIRECTORY
from opencoach.authentication.auth import ENV_PATH
print(json.dumps({
    "db": str(DEFAULT_DATABASE_PATH), "state": str(STATE_PATH), "backups": str(DEFAULT_BACKUP_DIRECTORY),
    "env": str(ENV_PATH), "code": str(CODE_ROOT), "marker": os.environ.get("OPENCOACH_TEST_MARQUEUR"),
}))
"""
    output = subprocess.run(
        [sys.executable, "-c", script], env=environment, capture_output=True, text=True, check=True
    ).stdout
    paths = json.loads(output.strip().splitlines()[-1])
    home = tmp_path.resolve()
    assert Path(paths["db"]) == home / "data" / "opencoach.db"
    assert Path(paths["state"]).is_relative_to(home / "data")
    assert Path(paths["backups"]) == home / "data" / "backups"
    assert Path(paths["env"]) == home / ".env"
    assert paths["marker"] == "lu-dans-home"
    # Le code (VERSION, migrations) reste celui de la version qui tourne.
    assert Path(paths["code"]) == project_root()


def test_la_sante_donne_la_version():
    from fastapi.testclient import TestClient

    from opencoach.api.app import _application_version
    from opencoach.api.health import router
    from fastapi import FastAPI

    app = FastAPI()
    app.include_router(router)
    body = TestClient(app).get("/api/health").json()
    assert body == {"status": "healthy", "version": _application_version()}


def test_les_services_tournent_sur_la_version_figee():
    for unit in (project_root() / "systemd").glob("opencoach-*.service"):
        text = unit.read_text(encoding="utf-8")
        for line in text.splitlines():
            if line.startswith(("ExecStart=", "WorkingDirectory=", "Environment=PYTHONPATH=")):
                assert "@PROJECT_ROOT@" not in line, f"{unit.name} exécute le dépôt : {line}"
        assert "Environment=OPENCOACH_HOME=@PROJECT_ROOT@" in text, unit.name
        assert "EnvironmentFile=@PROJECT_ROOT@/.env" in text, unit.name
