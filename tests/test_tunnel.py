"""Accès internet : tunnel Cloudflare réglé dans Administration (faux système, aucun vrai cloudflared)."""

from __future__ import annotations

import base64
import json
from pathlib import Path

import pytest

from opencoach.services import tunnel


def _token(tunnel_id="11111111-2222-3333-4444-555555555555", secret="c2VjcmV0"):
    raw = json.dumps({"a": "compte", "t": tunnel_id, "s": secret}).encode()
    return base64.b64encode(raw).decode().rstrip("=")


class FakeProcess:
    def __init__(self):
        self.stopped = False

    def poll(self):
        return 1 if self.stopped else None

    def terminate(self):
        self.stopped = True

    def wait(self, timeout=None):
        return 0

    def kill(self):
        self.stopped = True


class FakeSystem(tunnel.TunnelSystem):
    def __init__(self, home: Path, *, accepts=True, log_text="", installed=True):
        self.home = home
        self.accepts, self.log_text, self.installed = accepts, log_text, installed
        self.calls: list[tuple] = []
        self.active = False
        self.legacy = "active"
        self.trial_tokens: list[str] = []

    def binary(self):
        return Path("/bin/cloudflared") if self.installed else None

    def systemctl(self, *arguments, user=True):
        self.calls.append((user, *arguments))
        if not user:
            return 0, self.legacy
        if arguments[0] == "is-active":
            return 0, "active" if self.active else "inactive"
        if arguments[0] == "restart":
            self.active = True
        if arguments[:2] == ("disable", "--now"):
            self.active = False
        return 0, ""

    def connections(self, port):
        if port == tunnel.TRIAL_PORT:
            return 4 if self.accepts else 0
        return 4 if self.active else None

    def start_trial(self, binary, token_file, port, log):
        assert oct(token_file.stat().st_mode & 0o777) == "0o600"
        self.trial_tokens.append(token_file.read_text())
        log.write_text(self.log_text)
        return FakeProcess()

    def sleep(self, seconds):
        pass


def test_jeton_lu_dans_la_commande_de_cloudflare():
    token = _token()
    assert tunnel.extract_token(f"sudo cloudflared service install {token}\n") == token
    assert tunnel.tunnel_id(token) == "11111111-2222-3333-4444-555555555555"
    for bad in ["", "abc", "eyJ" + "x" * 60, "jeton@exemple.fr"]:
        with pytest.raises(tunnel.TunnelError, match="pas un jeton"):
            tunnel.extract_token(bad)


def test_jeton_essaye_puis_garde(tmp_path):
    system = FakeSystem(tmp_path)
    token = _token()
    state = tunnel.save_token(f"cloudflared service install {token}", system)
    assert system.trial_tokens == [token]
    saved = system.token_path
    assert saved.read_text() == token and oct(saved.stat().st_mode & 0o777) == "0o600"
    assert (True, "enable", tunnel.UNIT) in system.calls and (True, "restart", tunnel.UNIT) in system.calls
    assert state["connected"] is True and state["has_token"] is True
    assert state["tunnel_id"] == "11111111-2222-3333-4444-555555555555"
    assert state["legacy_active"] is True
    assert token not in json.dumps(state)

    stopped = tunnel.stop(system)
    assert stopped["service"] == "inactive" and stopped["connected"] is False


@pytest.mark.parametrize(
    ("log_text", "message"),
    [
        ("ERR Register tunnel error: Unauthorized: Invalid tunnel secret", "Cloudflare refuse ce jeton"),
        ('ERR Register tunnel error from server side error="Failed to get tunnel"', "Cloudflare refuse ce jeton"),
        ("ERR failed to dial", "ne s'est pas connecté"),
    ],
)
def test_jeton_refuse_ne_touche_pas_au_tunnel_en_place(tmp_path, log_text, message):
    system = FakeSystem(tmp_path, accepts=False, log_text=log_text)
    _old = _token(tunnel_id="ancien-tunnel")
    system.token_path.parent.mkdir(parents=True)
    system.token_path.write_text(_old)
    with pytest.raises(tunnel.TunnelError, match=message):
        tunnel.save_token(_token(), system, trial_seconds=3)
    assert system.token_path.read_text() == _old
    assert not any(call[1] == "restart" for call in system.calls)


def test_sans_cloudflared_ni_jeton(tmp_path):
    with pytest.raises(tunnel.TunnelError, match="install-cloudflared.sh"):
        tunnel.save_token(_token(), FakeSystem(tmp_path, installed=False))
    with pytest.raises(tunnel.TunnelError, match="Aucun jeton"):
        tunnel.restart(FakeSystem(tmp_path))
    state = tunnel.status(FakeSystem(tmp_path, installed=False))
    assert state["installed"] is False and state["has_token"] is False


def test_api_reservee_a_l_admin_et_sans_jeton(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import require_admin

    system = FakeSystem(tmp_path)
    monkeypatch.setattr(tunnel, "TunnelSystem", lambda: system)
    from opencoach.api.admin_tunnel import router

    # Toutes les routes passent par require_admin.
    assert any(dependency.dependency is require_admin for dependency in router.dependencies)
    app = create_app()
    client = TestClient(app)
    app.dependency_overrides[require_admin] = lambda: None
    assert client.get("/api/admin/tunnel").json()["has_token"] is False
    assert client.put("/api/admin/tunnel/token", json={"token": "n'importe quoi"}).status_code == 422
    token = _token()
    response = client.put("/api/admin/tunnel/token", json={"token": token})
    assert response.status_code == 200 and token not in response.text
    assert response.json()["connected"] is True
    assert client.post("/api/admin/tunnel/stop").json()["service"] == "inactive"
    assert client.post("/api/admin/tunnel/restart").json()["connected"] is True
