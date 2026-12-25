"""Santé du serveur : contrôles lus sans rien modifier, réservés à l'admin."""

from collections import namedtuple
from pathlib import Path
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.database.base import Base
from opencoach.database.models import User
from opencoach.database.models.problem_report import ProblemReport
from opencoach.database.session import get_db
from opencoach.services import server_health as health

NOW = datetime(2026, 6, 10, 12, 0, tzinfo=timezone.utc)
Usage = namedtuple("Usage", "total used free")
GB = 1024**3


def _readers(**overrides):
    values = dict(
        now=lambda: NOW,
        disk_usage=lambda _path: Usage(100 * GB, 40 * GB, 60 * GB),
        meminfo=lambda: {"MemTotal": 8 * GB, "MemAvailable": 5 * GB},
        loadavg=lambda: (0.4, 0.5, 0.3),
        cpu_count=lambda: 4,
        machine_uptime=lambda: 3 * 86400 + 4 * 3600,
        tasks=lambda: [{"label": "Synchro COROS", "status": "ok"}],
        backups=lambda: [SimpleNamespace(created_at=NOW - timedelta(hours=9), size_bytes=80 * 1024**2)],
        export_status=lambda: None,
        backup_status=lambda: None,
        drill_status=lambda: {"status": "success", "executed_at": (NOW - timedelta(days=2)).isoformat(), "counts": {"activities": 12}},
        tunnel=lambda: {"installed": True, "connected": True, "has_token": True},
        brouter=lambda: True,
        code_root=lambda: Path("/srv/oc/opencoach-prod/releases/1.91.0-abcdef1"),
    )
    values.update(overrides)
    return health.HealthReaders(**values)


@pytest.fixture(autouse=True)
def surveillance_reglee(monkeypatch):
    # La surveillance externe a ses propres tests (test_monitoring.py).
    monkeypatch.setattr(
        health, "_monitoring_check",
        lambda db, now: health.Check("monitoring", "Surveillance externe", "ok", "Réglée.", "services"),
    )


@pytest.fixture
def db():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _by_id(report):
    return {check["id"]: check for check in report["checks"]}


def test_tout_va_bien(db):
    report = health.server_health(db, _readers())
    assert report["status"] == "ok" and report["headline"] == "Tout fonctionne."
    assert report["machine_uptime"] == "3 jours 4 h"
    assert [gauge["id"] for gauge in report["gauges"]] == ["disk", "memory", "load"]
    assert _by_id(report)["disk"]["detail"] == "60 Go libres."


def test_problemes_nommes_par_gravite(db):
    db.add(ProblemReport(fingerprint="x", source="server", level="error", title="Boum", last_seen_at=NOW.replace(tzinfo=None)))
    db.commit()
    report = health.server_health(db, _readers(
        disk_usage=lambda _path: Usage(100 * GB, 97 * GB, 3 * GB),
        backups=lambda: [SimpleNamespace(created_at=NOW - timedelta(days=4), size_bytes=1)],
        tasks=lambda: [{"label": "Sauvegarde", "status": "error"}],
        brouter=lambda: False,
    ))
    checks = _by_id(report)
    assert report["status"] == "error"
    assert report["headline"].startswith("À régler : disque, sauvegarde, tâches automatiques")
    assert checks["journal"]["status"] == "warning" and checks["brouter"]["status"] == "warning"
    assert "Sauvegarde" in checks["tasks"]["detail"]


def test_une_mesure_en_echec_ne_cache_pas_les_autres(db):
    def broken():
        raise RuntimeError("systemd absent")

    report = health.server_health(db, _readers(tasks=broken, tunnel=broken, loadavg=broken))
    checks = _by_id(report)
    assert checks["tasks"]["status"] == "muted" and checks["tunnel"]["status"] == "muted"
    assert checks["load"]["status"] == "muted" and checks["disk"]["status"] == "ok"


def test_textes_lisibles():
    assert health.readable_size(1.25 * GB) == "1,2 Go"
    assert health.readable_age(timedelta(minutes=12)) == "il y a 12 min"
    assert health.readable_duration(5 * 3600 + 7 * 60) == "5 h 07"


def test_reserve_a_l_admin(db, monkeypatch):
    readers = _readers()
    monkeypatch.setattr(health, "HealthReaders", lambda: readers)
    user = User(id=uuid4(), email="admin@example.test", username="admin", active=True, is_admin=True)
    db.add(user)
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: user.id
    client = TestClient(app)
    assert client.get("/api/admin/health").json()["status"] == "ok"
    user.is_admin = False
    db.commit()
    assert client.get("/api/admin/health").status_code == 403


def test_synchro_coros_des_sorties_compte(db):
    """La synchro des sorties (toutes les 15 min) compte, pas seulement la synchro complète du jour."""
    from opencoach.database.models import AthleteProfile, IntegrationConnection

    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    db.add(profile)
    now = datetime.now(timezone.utc)
    db.add(IntegrationConnection(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros", enabled=True,
        last_synced_at=(now - timedelta(hours=8)).replace(tzinfo=None),
        config={"coros_activities_sync": {"finished_at": (now - timedelta(minutes=10)).isoformat()}},
    ))
    db.commit()
    assert _by_id(health.server_health(db, _readers()))["sync-coros"]["status"] == "ok"


def test_sauvegarde_verifiee_ou_en_echec(db):
    latest = SimpleNamespace(filename="opencoach-a.zip", created_at=NOW - timedelta(hours=9), size_bytes=80 * 1024**2)
    ok = health.server_health(db, _readers(backups=lambda: [latest], backup_status=lambda: {"status": "success", "filename": "opencoach-a.zip", "verified": True}))
    assert "Vérifiée" in _by_id(ok)["backup"]["detail"]
    failed = {"status": "failed", "executed_at": (NOW - timedelta(hours=1)).isoformat(), "error": "La sauvegarde ne se relit pas : base SQLite corrompue."}
    check = _by_id(health.server_health(db, _readers(backups=lambda: [latest], backup_status=lambda: failed)))["backup"]
    assert check["status"] == "error" and "corrompue" in check["detail"]


def test_code_en_service(db):
    report = health.server_health(db, _readers())
    assert _by_id(report)["release"]["status"] == "ok"
    assert "1.91.0-abcdef1" in _by_id(report)["release"]["detail"]
    dev = health.server_health(db, _readers(code_root=lambda: Path("/home/x/Projects/OpenCoach")))
    assert _by_id(dev)["release"]["status"] == "warning"
    assert "install-services.sh" in _by_id(dev)["release"]["detail"]


def test_exercice_de_restauration():
    assert health._drill_check(None, NOW).status == "muted"
    ok = health._drill_check({"status": "success", "executed_at": (NOW - timedelta(days=2)).isoformat(), "counts": {"activities": 12}}, NOW)
    assert ok.status == "ok" and "12 sorties" in ok.detail
    old = health._drill_check({"status": "success", "executed_at": (NOW - timedelta(days=12)).isoformat()}, NOW)
    assert old.status == "warning"
    failed = health._drill_check({"status": "failed", "executed_at": NOW.isoformat(), "error": "archive illisible"}, NOW)
    assert failed.status == "error" and "archive illisible" in failed.detail
