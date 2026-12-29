"""Invitations : demande publique, notification des admins, lien à usage unique."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api import auth as auth_api
from opencoach.api import invitations as invitations_api
from opencoach.authentication.middleware import AuthenticationMiddleware
from opencoach.database import session as database_session
from opencoach.database.base import Base
from opencoach.database.models import Invitation, InvitationRequest, User
from opencoach.services import invitations as service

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
    notified: list[str] = []
    monkeypatch.setattr(service, "_notify_admins", lambda db, name: notified.append(name))
    sent: list[tuple[str, str]] = []
    monkeypatch.setattr(
        service, "_send_invitation_email",
        lambda db, email, first, link, **_: (sent.append((email, link)) or (True, None)),
    )
    service.reset_rate_limit()
    auth_api._login_states.clear()

    app = FastAPI()
    app.add_middleware(AuthenticationMiddleware)
    app.include_router(auth_api.router)
    app.include_router(invitations_api.router)
    app.include_router(invitations_api.admin_router)

    def get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[database_session.get_db] = get_db
    client = TestClient(app)
    # Premier compte = administrateur.
    first = client.post(
        "/api/auth/register",
        json={"first_name": "Camille", "last_name": "Test", "email": "camille@example.test", "pin": PIN},
    )
    assert first.status_code == 201
    return client, TestSession, notified, sent, first.json()["username"]


def _login(client, username):
    assert client.post("/api/auth/login", json={"username": username, "pin": PIN}).status_code == 200


def _ask(client, email="alex@example.test", **extra):
    return client.post(
        "/api/invitations/request",
        json={"first_name": "Alex", "last_name": "Martin", "email": email, "message": "Je cours en club", **extra},
    )


def test_demande_publique_previent_les_admins(env):
    client, TestSession, notified, _, _ = env
    assert _ask(client).status_code == 202
    assert notified == ["Alex Martin"]
    # Même adresse redemandée : une seule demande, pas de nouvelle alerte.
    assert _ask(client).status_code == 202
    assert notified == ["Alex Martin"]
    with TestSession() as db:
        assert len(db.scalars(select(InvitationRequest)).all()) == 1


def test_demande_d_une_adresse_deja_inscrite_ne_dit_rien(env):
    client, TestSession, notified, _, _ = env
    assert _ask(client, email="camille@example.test").status_code == 202
    assert notified == []
    with TestSession() as db:
        assert db.scalars(select(InvitationRequest)).all() == []


def test_robot_et_rafale_refuses(env):
    client, TestSession, notified, _, _ = env
    assert _ask(client, website="http://spam.example.test").status_code == 202
    assert notified == []
    assert _ask(client, email="a1@example.test").status_code == 202
    assert _ask(client, email="a2@example.test").status_code == 202
    assert _ask(client, email="a3@example.test").status_code == 202
    assert _ask(client, email="a4@example.test").status_code == 429
    assert _ask(client, email="pas-une-adresse").status_code == 422


def test_seul_un_admin_voit_et_invite(env):
    client, _, _, _, _ = env
    assert client.get("/api/admin/invitations").status_code == 401
    assert client.post("/api/admin/invitations", json={"email": "x@example.test"}).status_code == 401


def test_invitation_depuis_une_demande_puis_creation_du_compte(env):
    client, TestSession, _, sent, admin = env
    _ask(client)
    _login(client, admin)
    listing = client.get("/api/admin/invitations").json()
    request_id = listing["requests"][0]["id"]
    created = client.post("/api/admin/invitations", json={"request_id": request_id})
    assert created.status_code == 201
    body = created.json()
    assert body["mail_sent"] is True and body["invitation"]["state"] == "pending"
    token = body["link"].rsplit("/", 1)[1]
    assert sent == [("alex@example.test", body["link"])]
    assert client.get("/api/admin/invitations").json()["requests"][0]["status"] == "invited"

    client.cookies.clear()
    preview = client.get(f"/api/invitations/{token}")
    assert preview.status_code == 200 and preview.json()["first_name"] == "Alex"

    # Autre adresse que celle invitée : refusé.
    wrong = client.post(
        "/api/auth/register",
        json={"first_name": "Alex", "last_name": "Martin", "email": "autre@example.test", "pin": PIN,
              "invitation_token": token},
    )
    assert wrong.status_code == 403
    ok = client.post(
        "/api/auth/register",
        json={"first_name": "Alex", "last_name": "Martin", "email": "Alex@example.test", "pin": PIN,
              "invitation_token": token},
    )
    assert ok.status_code == 201
    with TestSession() as db:
        user = db.scalar(select(User).where(User.email == "alex@example.test"))
        assert user.is_admin is False
        invitation = db.scalar(select(Invitation))
        assert invitation.used_at is not None and invitation.user_id == user.id

    # Lien déjà utilisé.
    assert client.get(f"/api/invitations/{token}").status_code == 404
    again = client.post(
        "/api/auth/register",
        json={"first_name": "Alex", "last_name": "Bis", "email": "alex2@example.test", "pin": PIN,
              "invitation_token": token},
    )
    assert again.status_code == 403


def test_nouvelle_invitation_annule_l_ancienne_et_lien_perime(env):
    client, TestSession, _, _, admin = env
    _login(client, admin)
    first = client.post("/api/admin/invitations", json={"email": "sam@example.test", "first_name": "Sam"}).json()
    second = client.post("/api/admin/invitations", json={"email": "sam@example.test"}).json()
    old_token = first["link"].rsplit("/", 1)[1]
    new_token = second["link"].rsplit("/", 1)[1]
    assert client.get(f"/api/invitations/{old_token}").status_code == 404
    assert client.get(f"/api/invitations/{new_token}").status_code == 200
    states = {row["id"]: row["state"] for row in client.get("/api/admin/invitations").json()["invitations"]}
    assert states[first["invitation"]["id"]] == "revoked"

    with TestSession() as db:
        invitation = db.get(Invitation, UUID(second["invitation"]["id"]))
        invitation.expires_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=1)
        db.commit()
    assert client.get(f"/api/invitations/{new_token}").status_code == 404


def test_refuser_une_demande_et_retirer_une_invitation(env):
    client, _, _, _, admin = env
    _ask(client)
    _login(client, admin)
    request_id = client.get("/api/admin/invitations").json()["requests"][0]["id"]
    assert client.post(f"/api/admin/invitations/requests/{request_id}/decline").status_code == 204
    assert client.get("/api/admin/invitations").json()["requests"][0]["status"] == "declined"
    created = client.post("/api/admin/invitations", json={"email": "lou@example.test"}).json()
    assert client.delete(f"/api/admin/invitations/{created['invitation']['id']}").status_code == 204
    token = created["link"].rsplit("/", 1)[1]
    assert client.get(f"/api/invitations/{token}").status_code == 404


def test_pas_d_invitation_pour_une_adresse_deja_inscrite(env):
    client, _, _, _, admin = env
    _login(client, admin)
    response = client.post("/api/admin/invitations", json={"email": "camille@example.test"})
    assert response.status_code == 422


def test_notification_reservee_aux_admins():
    from opencoach.services.notification_preferences import NOTIFICATION_KINDS

    kind = next(k for k in NOTIFICATION_KINDS if k.key == "invitation_requests")
    assert kind.admin_only is True


def test_alerte_enregistree_pour_l_admin(monkeypatch):
    from opencoach.database.models import AthleteProfile, Notification

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    with TestSession() as db:
        admin = User(email="a@example.test", username="tesca1", pin_hash="x", pin_salt="y", active=True, is_admin=True)
        other = User(email="b@example.test", username="tesbo1", pin_hash="x", pin_salt="y", active=True, is_admin=False)
        db.add_all([AthleteProfile(user=admin, first_name="A", last_name="T"),
                    AthleteProfile(user=other, first_name="B", last_name="T")])
        db.commit()
        service._notify_admins(db, "Alex Martin")
        rows = db.scalars(select(Notification)).all()
        assert [row.user_id for row in rows] == [admin.id]
        assert "Alex Martin" in rows[0].body
        assert rows[0].category == "system"
