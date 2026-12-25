"""Surveillance externe : pulsations vers un service tiers, adresses chiffrées."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.database.base import Base
from opencoach.database.models import MonitoringSettings, User
from opencoach.database.session import get_db
from opencoach.services import monitoring
from opencoach.services import server_health as health

URL = "https://ping.example.test/0b1c2d3e-aaaa-bbbb-cccc-1234567890ab"
BACKUP_URL = "https://ping.example.test/backup-9f3a"


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(id=uuid4(), email="admin@example.test", username="admin", active=True, is_admin=True)
    db.add(user)
    db.commit()
    sent: list[str] = []
    monkeypatch.setattr(monitoring, "ping", lambda url: sent.append(url) or None)
    monkeypatch.setattr(monitoring, "backend_answers", lambda base_url=None: True)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: user.id
    return TestClient(app), db, sent


def test_adresses_chiffrees_et_masquees(setup):
    client, db, _ = setup
    response = client.put("/api/admin/monitoring", json={"heartbeat_url": URL, "backup_url": BACKUP_URL})
    assert response.status_code == 200
    body = response.json()
    assert body["heartbeat"]["url"] == "https://ping.example.test/…90ab"
    assert "0b1c2d3e" not in response.text
    row = db.get(MonitoringSettings, 1)
    assert URL.encode() not in row.encrypted_heartbeat_url
    assert monitoring.urls(db) == {"heartbeat": URL, "backup": BACKUP_URL}
    # Absente : inchangée ; vide : retirée.
    client.put("/api/admin/monitoring", json={"backup_url": ""})
    assert monitoring.urls(db) == {"heartbeat": URL, "backup": None}


def test_adresse_refusee(setup):
    client, _, _ = setup
    assert client.put("/api/admin/monitoring", json={"heartbeat_url": "ftp://x.example.test"}).status_code == 422
    assert client.put("/api/admin/monitoring", json={"heartbeat_url": "https://a:b@x.example.test/p"}).status_code == 422


def test_pulsation_seulement_si_le_serveur_repond(setup):
    _, db, _ = setup
    monitoring.save_urls(db, heartbeat_url=URL, backup_url=None)
    sent: list[str] = []
    assert monitoring.send_heartbeat(db, sender=lambda url: sent.append(url) or None, backend_check=lambda: False) is False
    assert sent == []
    assert "ne répond pas" in db.get(MonitoringSettings, 1).heartbeat_error
    assert monitoring.send_heartbeat(db, sender=lambda url: sent.append(url) or None, backend_check=lambda: True) is True
    assert sent == [URL]
    row = db.get(MonitoringSettings, 1)
    assert row.heartbeat_at is not None and row.heartbeat_error is None


def test_rien_sans_reglage(setup):
    _, db, sent = setup
    assert monitoring.send_heartbeat(db) is False
    assert monitoring.ping_backup(db) is False
    assert sent == []


def test_erreur_du_service_notee(setup):
    _, db, _ = setup
    monitoring.save_urls(db, heartbeat_url=None, backup_url=BACKUP_URL)
    assert monitoring.ping_backup(db, sender=lambda url: "Le service a répondu 404 : vérifie l'adresse.") is False
    assert "404" in db.get(MonitoringSettings, 1).backup_error


def test_bouton_tester(setup):
    client, _, sent = setup
    assert client.post("/api/admin/monitoring/test/heartbeat").status_code == 422
    client.put("/api/admin/monitoring", json={"heartbeat_url": URL})
    response = client.post("/api/admin/monitoring/test/heartbeat")
    assert response.json() == {"ok": True, "error": None}
    assert sent == [URL]
    assert client.get("/api/admin/monitoring").json()["heartbeat"]["last_at"] is not None


def test_sante_du_serveur(setup):
    _, db, _ = setup
    now = datetime(2026, 12, 25, 12, 0, tzinfo=timezone.utc)
    assert health._monitoring_check(db, now).status == "warning"
    monitoring.save_urls(db, heartbeat_url=URL, backup_url=None)
    assert health._monitoring_check(db, now).status == "muted"
    row = db.get(MonitoringSettings, 1)
    row.heartbeat_at = (now - timedelta(minutes=10)).replace(tzinfo=None)
    db.commit()
    check = health._monitoring_check(db, now)
    assert check.status == "ok" and "il y a 10 min" in check.detail


def test_reserve_a_l_admin(setup):
    client, db, _ = setup
    other = User(id=uuid4(), email="b@example.test", username="bob", active=True, is_admin=False)
    db.add(other)
    db.commit()
    client.app.dependency_overrides[get_current_user_id] = lambda: other.id
    assert client.get("/api/admin/monitoring").status_code == 403


def test_vrai_envoi_sur_une_adresse_injoignable():
    # Port fermé en local : message d'erreur lisible, aucune exception.
    error = monitoring.ping("http://127.0.0.1:9/ping")
    assert error and error.startswith("Service injoignable")
