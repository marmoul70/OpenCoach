"""Sécurité des comptes : inscription fermée, rôle admin, sessions révocables."""

from __future__ import annotations

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api import auth as auth_api
from opencoach.api import backups as backups_api
from opencoach.authentication import COOKIE_NAME, create_session_token
from opencoach.authentication.auth import read_session_identity
from opencoach.authentication.middleware import AuthenticationMiddleware
from opencoach.database import session as database_session
from opencoach.database.base import Base
from opencoach.database.models.user import User

pytestmark = pytest.mark.real_auth

PIN = "135790"


@pytest.fixture
def environnement(monkeypatch, tmp_path):
    monkeypatch.setenv("OPENCOACH_AUTH_SESSION_SECRET", "secret-de-test")

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    monkeypatch.setattr(database_session, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "SessionLocal", TestSession)
    monkeypatch.setattr(backups_api, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "send_welcome_email_safely", lambda **_: None)
    monkeypatch.setattr(
        backups_api,
        "_service",
        lambda: type("ServiceVide", (), {"list_backups": lambda self: []})(),
    )
    auth_api._login_states.clear()

    app = FastAPI()
    app.add_middleware(AuthenticationMiddleware)
    app.include_router(auth_api.router)
    app.include_router(backups_api.router)

    def get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[database_session.get_db] = get_db

    return TestClient(app), TestSession


def _inscrire(client, prenom, email):
    return client.post(
        "/api/auth/register",
        json={
            "first_name": prenom,
            "last_name": "Test",
            "email": email,
            "pin": PIN,
        },
    )


def _connecter(client, username):
    response = client.post(
        "/api/auth/login",
        json={"username": username, "pin": PIN},
    )
    assert response.status_code == 200
    return response


def test_premier_compte_admin_puis_inscription_fermee(environnement):
    client, TestSession = environnement

    premier = _inscrire(client, "Alice", "alice@example.com")
    assert premier.status_code == 201

    # Un visiteur anonyme ne peut plus créer de compte.
    anonyme = _inscrire(client, "Bob", "bob@example.com")
    assert anonyme.status_code == 403

    with TestSession() as db:
        users = db.scalars(select(User)).all()
        assert len(users) == 1
        assert users[0].is_admin is True


def test_admin_peut_creer_un_compte_non_admin(environnement):
    client, TestSession = environnement

    alice = _inscrire(client, "Alice", "alice@example.com").json()["username"]
    _connecter(client, alice)

    bob = _inscrire(client, "Bob", "bob@example.com")
    assert bob.status_code == 201

    with TestSession() as db:
        compte = db.scalar(select(User).where(User.email == "bob@example.com"))
        assert compte.is_admin is False

    # Bob, non admin, ne peut ni créer de compte ni voir les sauvegardes.
    client.cookies.clear()
    _connecter(client, bob.json()["username"])
    assert _inscrire(client, "Eve", "eve@example.com").status_code == 403
    assert client.get("/api/backups").status_code == 403
    assert client.get("/api/auth/account").json()["is_admin"] is False


def test_sauvegardes_reservees_a_l_admin(environnement):
    client, _ = environnement

    alice = _inscrire(client, "Alice", "alice@example.com").json()["username"]

    assert client.get("/api/backups").status_code == 401

    _connecter(client, alice)
    assert client.get("/api/backups").status_code == 200
    assert client.get("/api/auth/account").json()["is_admin"] is True


def test_restauration_publique_refusee_apres_installation(environnement):
    client, _ = environnement

    _inscrire(client, "Alice", "alice@example.com")

    response = client.post(
        "/api/backups/restore",
        content=b"PK",
        headers={"content-type": "application/zip"},
    )
    assert response.status_code == 401


def test_deconnexion_de_tous_les_appareils(environnement):
    client, _ = environnement

    alice = _inscrire(client, "Alice", "alice@example.com").json()["username"]
    _connecter(client, alice)
    ancien_cookie = client.cookies.get(COOKIE_NAME)

    assert client.get("/api/auth/session").status_code == 200
    assert client.post("/api/auth/logout-all").status_code == 200

    # Le cookie émis avant la révocation n'est plus accepté.
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, ancien_cookie)
    assert client.get("/api/auth/session").status_code == 401
    assert client.get("/api/auth/account").status_code == 401

    # Une nouvelle connexion fonctionne.
    client.cookies.clear()
    _connecter(client, alice)
    assert client.get("/api/auth/account").status_code == 200


def test_changement_de_pin_revoque_les_autres_sessions(environnement):
    client, _ = environnement

    alice = _inscrire(client, "Alice", "alice@example.com").json()["username"]
    _connecter(client, alice)
    autre_appareil = client.cookies.get(COOKIE_NAME)

    response = client.post(
        "/api/auth/change-pin",
        json={"current_pin": PIN, "new_pin": "246801"},
    )
    assert response.status_code == 200

    # L'appareil courant reste connecté avec son nouveau cookie.
    assert client.get("/api/auth/account").status_code == 200

    # L'autre appareil n'a que l'ancien cookie (vider d'abord : selon la version
    # du client de test, « set » ajoute un second cookie au lieu de remplacer).
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, autre_appareil)
    assert client.get("/api/auth/account").status_code == 401


def test_compte_desactive_refuse(environnement):
    client, TestSession = environnement

    alice = _inscrire(client, "Alice", "alice@example.com").json()["username"]
    _connecter(client, alice)

    with TestSession() as db:
        compte = db.scalar(select(User))
        compte.active = False
        db.commit()

    assert client.get("/api/auth/account").status_code == 401


def test_ancien_format_de_cookie_accepte_en_version_zero(monkeypatch):
    monkeypatch.setenv("OPENCOACH_AUTH_SESSION_SECRET", "secret-de-test")

    token, _ = create_session_token("abc", 3)
    identite = read_session_identity(token)
    assert identite is not None
    assert identite.session_version == 3

    # Ancien cookie sans version : reconstruit avec la même signature.
    import hashlib
    import hmac

    payload = "4102444800.abc.nonce"
    signature = hmac.new(
        b"secret-de-test", payload.encode(), hashlib.sha256
    ).hexdigest()
    ancien = read_session_identity(f"{payload}.{signature}")
    assert ancien is not None
    assert ancien.session_version == 0

    # Une version modifiée invalide la signature.
    expires, user_id, _version, nonce, sig = token.split(".")
    falsifie = ".".join([expires, user_id, "0", nonce, sig])
    assert read_session_identity(falsifie) is None


def test_verrou_par_compte_meme_depuis_plusieurs_adresses(environnement, monkeypatch):
    client, TestSession = environnement
    assert _inscrire(client, "Alice", "alice@example.com").status_code == 201
    with TestSession() as db:
        username = db.scalars(select(User)).one().username

    adresses = iter(f"203.0.113.{n}" for n in range(1, 50))
    monkeypatch.setattr(auth_api, "_client_key", lambda request: next(adresses))

    # Une adresse différente à chaque essai : le verrou par adresse ne joue pas.
    for _ in range(9):
        faux = client.post("/api/auth/login", json={"username": username, "pin": "000001"})
        assert faux.status_code == 401
    dixieme = client.post("/api/auth/login", json={"username": username, "pin": "000001"})
    assert dixieme.status_code == 401

    # Le compte est verrouillé, même avec le bon PIN depuis une nouvelle adresse.
    bloque = client.post("/api/auth/login", json={"username": username, "pin": PIN})
    assert bloque.status_code == 429

    # Un identifiant inconnu se comporte pareil (rien ne dit qu'il n'existe pas).
    for _ in range(10):
        assert client.post("/api/auth/login", json={"username": "inconnu", "pin": "000001"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "inconnu", "pin": "000001"}).status_code == 429


def test_les_essais_oublies_ne_grossissent_pas_sans_fin(monkeypatch):
    monkeypatch.setattr(auth_api, "MAX_LOGIN_STATES", 3)
    auth_api._login_states.clear()
    for n in range(5):
        auth_api._login_states[f"10.0.0.{n}"].failures = 1
    auth_api._login_states["verrouille"].locked_until = 10**12
    auth_api._prune_login_states(now=100.0)
    assert list(auth_api._login_states) == ["verrouille"]
    auth_api._login_states.clear()
