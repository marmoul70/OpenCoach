"""Configuration du serveur d'e-mails par l'administrateur."""

import smtplib
import ssl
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
from opencoach.database.models import MailSettings, User
from opencoach.database.session import get_db
from opencoach.services.mail_settings import load_smtp_config


PAYLOAD = {
    "host": "smtp.example.test",
    "port": 587,
    "security": "starttls",
    "username": "eva",
    "password": "secret-smtp",
    "from_email": "coach@example.test",
    "from_name": "OpenCoach",
}


class FakeSMTP:
    sent: list = []
    login_error: Exception | None = None

    def __init__(self, host, port, timeout, context=None):
        self.address = (host, port)
        self.steps = ["ssl"] if context else []

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def ehlo(self):
        return None

    def starttls(self, context):
        assert context.verify_mode == ssl.CERT_REQUIRED
        self.steps.append("starttls")

    def login(self, username, password):
        if FakeSMTP.login_error:
            raise FakeSMTP.login_error
        self.steps.append((username, password))

    def send_message(self, message):
        FakeSMTP.sent.append((self.address, self.steps, message))


@pytest.fixture
def setup(monkeypatch):
    for name in ("HOST", "PORT", "USERNAME", "PASSWORD", "FROM_EMAIL", "FROM_NAME"):
        monkeypatch.delenv(f"SMTP_{name}", raising=False)
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    FakeSMTP.sent = []
    FakeSMTP.login_error = None
    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(smtplib, "SMTP_SSL", FakeSMTP)

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(id=uuid4(), email="admin@example.test", username="admin", active=True, is_admin=True)
    db.add(user)
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user_id] = lambda: user.id
    return TestClient(app), db, user


def test_password_is_encrypted_and_never_returned(setup):
    client, db, _ = setup
    assert client.get("/api/admin/mail").json()["source"] is None
    assert client.post("/api/admin/mail/test", json={"recipient": "a@example.test"}).status_code == 409

    response = client.put("/api/admin/mail", json=PAYLOAD)
    assert response.status_code == 200
    assert response.json()["source"] == "database"
    assert response.json()["password_set"] is True
    assert "secret-smtp" not in response.text
    assert "secret-smtp" not in client.get("/api/admin/mail").text
    assert b"secret-smtp" not in db.get(MailSettings, 1).encrypted_password
    assert "secret-smtp" not in repr(load_smtp_config(db))

    # Mot de passe vide : inchangé, le reste est modifié.
    client.put("/api/admin/mail", json={**PAYLOAD, "password": "", "from_name": "Coach"})
    config = load_smtp_config(db)
    assert (config.password, config.from_name) == ("secret-smtp", "Coach")


def test_known_password_is_not_sent_to_another_server(setup):
    client, db, _ = setup
    client.put("/api/admin/mail", json=PAYLOAD)
    response = client.put("/api/admin/mail", json={**PAYLOAD, "host": "autre.example.test", "password": ""})
    assert response.status_code == 422
    assert load_smtp_config(db).host == "smtp.example.test"


def test_test_mail_uses_saved_server(setup):
    client, _, _ = setup
    client.put("/api/admin/mail", json=PAYLOAD)
    assert client.post("/api/admin/mail/test", json={"recipient": "dest@example.test"}).status_code == 200
    address, steps, message = FakeSMTP.sent[0]
    assert address == ("smtp.example.test", 587)
    assert steps == ["starttls", ("eva", "secret-smtp")]
    assert message["To"] == "dest@example.test"

    client.put("/api/admin/mail", json={**PAYLOAD, "security": "ssl", "port": 465})
    client.post("/api/admin/mail/test", json={"recipient": "dest@example.test"})
    assert FakeSMTP.sent[1][1] == ["ssl", ("eva", "secret-smtp")]


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (smtplib.SMTPAuthenticationError(535, b"secret-smtp refuse"), "mot de passe"),
        (TimeoutError(), "ne répond pas"),
        (ConnectionRefusedError(), "injoignable"),
    ],
)
def test_test_mail_failure_is_explained(setup, error, expected):
    client, _, _ = setup
    client.put("/api/admin/mail", json=PAYLOAD)
    FakeSMTP.login_error = error
    response = client.post("/api/admin/mail/test", json={"recipient": "dest@example.test"})
    assert response.status_code == 422
    assert expected in response.json()["detail"]
    assert "secret-smtp" not in response.text


def test_legacy_environment_is_taken_over_then_ignored(setup, monkeypatch):
    client, db, _ = setup
    for name, value in {"HOST": "smtp.example.test", "PORT": "587", "USERNAME": "eva", "PASSWORD": "ancien", "FROM_EMAIL": "coach@example.test"}.items():
        monkeypatch.setenv(f"SMTP_{name}", value)
    before = client.get("/api/admin/mail")
    assert before.json()["source"] == "environment"
    assert "ancien" not in before.text

    assert client.put("/api/admin/mail", json={**PAYLOAD, "password": ""}).status_code == 200
    monkeypatch.setenv("SMTP_PASSWORD", "autre")
    assert load_smtp_config(db).password == "ancien"


def test_invalid_values_and_members_are_refused(setup):
    client, db, user = setup
    assert client.put("/api/admin/mail", json={**PAYLOAD, "from_name": "A\nBcc: x@example.test"}).status_code == 422
    assert client.put("/api/admin/mail", json={**PAYLOAD, "port": 0}).status_code == 422
    user.is_admin = False
    db.commit()
    assert client.get("/api/admin/mail").status_code == 403
    assert client.put("/api/admin/mail", json=PAYLOAD).status_code == 403
    assert client.post("/api/admin/mail/test", json={"recipient": "a@example.test"}).status_code == 403
