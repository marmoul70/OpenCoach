"""Vue d'ensemble de l'administration : dernière visite et montre reliée, sans rien de personnel."""

from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api import admin_overview as overview_api
from opencoach.api import auth as auth_api
from opencoach.api import feedback as feedback_api
from opencoach.authentication.middleware import AuthenticationMiddleware
from opencoach.database import session as database_session
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, IntegrationConnection, User
from opencoach.services import feedback as feedback_service
from opencoach.services.admin_overview import watch_state

pytestmark = pytest.mark.real_auth

PIN = "135790"
NOW = datetime(2026, 12, 26, 12, 0)


def test_etat_de_la_montre():
    recent = NOW - timedelta(hours=3)
    old = NOW - timedelta(days=3)
    assert watch_state([], NOW) == "none"
    # Désactivée ou sans secret : pas reliée.
    assert watch_state([(False, True, recent, {}), (True, False, recent, {})], NOW) == "none"
    assert watch_state([(True, True, recent, {})], NOW) == "linked"
    assert watch_state([(True, True, old, {})], NOW) == "stalled"
    assert watch_state([(True, True, None, None)], NOW) == "stalled"
    # La synchro des sorties compte aussi.
    config = {"coros_activities_sync": {"finished_at": recent.isoformat()}}
    assert watch_state([(True, True, old, config)], NOW) == "linked"


@pytest.fixture
def env(monkeypatch):
    monkeypatch.setenv("OPENCOACH_AUTH_SESSION_SECRET", "secret-de-test")
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    monkeypatch.setattr(database_session, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "send_welcome_email_safely", lambda **_: None)
    monkeypatch.setattr(feedback_service, "_send", lambda *args, **kwargs: None)
    auth_api._login_states.clear()
    app = FastAPI()
    app.add_middleware(AuthenticationMiddleware)
    for router in (auth_api.router, feedback_api.router, overview_api.router):
        app.include_router(router)

    def get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[database_session.get_db] = get_db
    client = TestClient(app)
    admin = client.post(
        "/api/auth/register",
        json={"first_name": "Camille", "last_name": "Test", "email": "camille@example.test", "pin": PIN},
    ).json()["username"]
    _login(client, admin)
    athlete = client.post(
        "/api/auth/register",
        json={"first_name": "Alex", "last_name": "Martin", "email": "alex@example.test", "pin": PIN, "accept_terms": True},
    ).json()["username"]
    return client, TestSession, admin, athlete


def _login(client, username):
    client.cookies.clear()
    assert client.post("/api/auth/login", json={"username": username, "pin": PIN}).status_code == 200


def test_vue_d_ensemble_sans_marque_ni_donnee(env):
    client, TestSession, admin, athlete = env
    with TestSession() as db:
        alex = db.scalar(select(User).where(User.username == athlete))
        profile = db.scalar(select(AthleteProfile).where(AthleteProfile.user_id == alex.id))
        db.add(IntegrationConnection(
            athlete_profile_id=profile.id, provider="intervals", enabled=True, encrypted_secret=b"x",
            last_synced_at=datetime.utcnow(), config={"athlete_id": "i123456"},
        ))
        db.commit()
    _login(client, athlete)
    client.post("/api/feedback", json={"kind": "idea", "message": "Une idée"})
    assert client.get("/api/admin/overview").status_code == 403

    _login(client, admin)
    body = client.get("/api/admin/overview").json()
    today = datetime.now(ZoneInfo("Europe/Paris")).date().isoformat()
    lines = {line["name"]: line for line in body["accounts"]}
    assert lines["Alex Martin"]["watch"] == "linked" and lines["Alex Martin"]["last_seen_on"] == today
    assert lines["Camille Test"]["watch"] == "none" and lines["Camille Test"]["is_self"]
    assert body["messages_unread"] == 1 and body["invitation_requests"] == 0
    # Ni fournisseur, ni identifiant de montre, ni adresse.
    text = str(body)
    assert "intervals" not in text and "i123456" not in text and "@" not in text
    assert set(lines["Alex Martin"]) == {"id", "name", "active", "is_admin", "is_self", "created_on", "last_seen_on", "watch"}
