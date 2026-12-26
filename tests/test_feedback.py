"""Messages des athlètes : envoi, lecture par l'admin, réponse notifiée."""

from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api import auth as auth_api
from opencoach.api import feedback as feedback_api
from opencoach.authentication.middleware import AuthenticationMiddleware
from opencoach.database import session as database_session
from opencoach.database.base import Base
from opencoach.services import feedback as service

pytestmark = pytest.mark.real_auth

PIN = "135790"


@pytest.fixture
def env(monkeypatch):
    monkeypatch.setenv("OPENCOACH_AUTH_SESSION_SECRET", "secret-de-test")
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    monkeypatch.setattr(database_session, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "send_welcome_email_safely", lambda **_: None)
    sent: list[dict] = []
    monkeypatch.setattr(service, "_send", lambda db, user_id, **kw: sent.append({"user_id": user_id, **kw}))
    auth_api._login_states.clear()

    app = FastAPI()
    app.add_middleware(AuthenticationMiddleware)
    app.include_router(auth_api.router)
    app.include_router(feedback_api.router)
    app.include_router(feedback_api.admin_router)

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
    client.cookies.clear()
    return client, sent, admin, athlete


def _login(client, username):
    client.cookies.clear()
    assert client.post("/api/auth/login", json={"username": username, "pin": PIN}).status_code == 200


def test_message_envoye_lu_et_repondu(env):
    client, sent, admin, athlete = env
    _login(client, athlete)
    created = client.post(
        "/api/feedback",
        json={"kind": "problem", "message": "  La carte ne s'affiche pas.  ", "page": "/activities/x?tab=map", "app_version": "1.105.0"},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["message"] == "La carte ne s'affiche pas." and body["page"] == "/activities/x"
    assert [message["title"] for message in sent] == ["Alex Martin signale un problème"]
    assert sent[0]["url"] == service.ADMIN_URL and sent[0]["kind"] == "feedback"
    # Un athlète ne lit pas la liste de l'admin.
    assert client.get("/api/admin/feedback").status_code == 403

    _login(client, admin)
    listing = client.get("/api/admin/feedback").json()
    assert listing["unread"] == 1
    message = listing["messages"][0]
    assert message["author"] == "Alex Martin" and message["app_version"] == "1.105.0" and not message["read"]
    replied = client.post(f"/api/admin/feedback/{message['id']}/reply", json={"reply": "Corrigé, merci !"})
    assert replied.status_code == 200 and replied.json()["read"]
    assert sent[-1]["title"] == "Réponse à ton message" and sent[-1]["body"] == "Corrigé, merci !"
    assert sent[-1]["kind"] == "feedback_replies" and sent[-1]["url"] == service.USER_URL
    assert client.get("/api/admin/feedback").json()["unread"] == 0

    _login(client, athlete)
    mine = client.get("/api/feedback").json()
    assert len(mine) == 1 and mine[0]["reply"] == "Corrigé, merci !"


def test_message_vide_ou_type_inconnu_refuse(env):
    client, sent, _, athlete = env
    _login(client, athlete)
    assert client.post("/api/feedback", json={"kind": "problem", "message": "   "}).status_code == 422
    assert client.post("/api/feedback", json={"kind": "autre", "message": "Bonjour"}).status_code == 422
    assert sent == []


def test_marquer_non_lu_et_supprimer(env):
    client, _, admin, athlete = env
    _login(client, athlete)
    client.post("/api/feedback", json={"kind": "idea", "message": "Un mode sombre plus contrasté"})
    _login(client, admin)
    message_id = client.get("/api/admin/feedback").json()["messages"][0]["id"]
    assert client.put(f"/api/admin/feedback/{message_id}/read", json={"read": True}).json()["read"]
    assert not client.put(f"/api/admin/feedback/{message_id}/read", json={"read": False}).json()["read"]
    assert client.delete(f"/api/admin/feedback/{message_id}").status_code == 204
    assert client.delete(f"/api/admin/feedback/{message_id}").status_code == 404


def test_admin_auteur_prevenu_et_notification_vue(env):
    client, sent, admin, _athlete = env
    _login(client, admin)
    assert client.post("/api/feedback", json={"kind": "idea", "message": "Essai de l'admin", "page": "/"}).status_code == 201
    # Un admin seul qui écrit voit quand même la notification arriver.
    assert any(item["kind"] == service.ADMIN_KIND for item in sent)


def test_ouvrir_la_liste_marque_la_notification_lue(env):
    from datetime import datetime

    from opencoach.database.models import Notification, User

    client, _sent, admin, _athlete = env
    db = database_session.SessionLocal()
    admin_id = db.query(User).filter(User.username == admin).one().id
    db.add(Notification(user_id=admin_id, title="Alex signale une idée", body="…", category="system", severity="info", url=service.ADMIN_URL, created_at=datetime(2026, 12, 26)))
    db.add(Notification(user_id=admin_id, title="Autre", body="…", category="system", severity="info", url="/plan", created_at=datetime(2026, 12, 26)))
    db.commit()
    db.close()
    _login(client, admin)
    assert client.get("/api/admin/feedback").status_code == 200
    db = database_session.SessionLocal()
    rows = {row.url: row.read_at for row in db.query(Notification).filter(Notification.user_id == admin_id)}
    db.close()
    assert rows[service.ADMIN_URL] is not None and rows["/plan"] is None
