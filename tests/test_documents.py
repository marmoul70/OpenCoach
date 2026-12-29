"""Mes documents : champs, chiffrement, fichiers, rappels de fin de validité."""

from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import AthleteDocument, AthleteDocumentFile, Notification
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.planning.documents import clean_fields, document_alert, expiry_status
from opencoach.services.documents import send_document_alerts

MORNING = datetime(2026, 12, 23, 9, 0, tzinfo=timezone.utc)
TODAY = date(2026, 12, 23)
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64


@pytest.fixture(autouse=True)
def _key(monkeypatch):
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())


def test_champs_nettoyes_et_bornes():
    assert clean_fields("emergency", {"name": "  Alex   Martin ", "phone": "06 00 00 00 00", "inconnu": "x", "relation": ""}) == {
        "name": "Alex Martin", "phone": "06 00 00 00 00",
    }
    with pytest.raises(ValueError):
        clean_fields("identity", {"doc_type": "carte de fidélité"})
    with pytest.raises(ValueError):
        clean_fields("licence", {"number": "9" * 41})


def test_rappels_un_mois_une_semaine_puis_expiree():
    month = document_alert("identity", "Passeport", date(2027, 1, 20), TODAY, set())
    assert month is not None and month.key.startswith("month:")
    assert document_alert("identity", "Passeport", date(2027, 1, 20), TODAY, {month.key}) is None
    week = document_alert("licence", "Licence FFA", date(2026, 12, 27), TODAY, set())
    assert week is not None and "4 jours" in week.title
    expired = document_alert("licence", "Licence FFA", date(2026, 12, 20), TODAY, set())
    assert expired is not None and "expirée" in expired.title
    assert document_alert("licence", "Licence FFA", date(2026, 11, 1), TODAY, set()) is None
    assert document_alert("emergency", "x", date(2026, 12, 27), TODAY, set()) is None
    assert expiry_status(date(2027, 6, 1), TODAY) == "valid"
    assert expiry_status(date(2027, 1, 10), TODAY) == "soon"
    assert expiry_status(None, TODAY) == "unknown"


def _client():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session = Session(engine)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    session.add(profile)
    session.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    return TestClient(app), session, user


def test_route_chiffre_les_informations_et_les_fichiers():
    client, session, _ = _client()
    empty = client.get("/api/documents").json()
    assert empty["identity"] is None and "passport" in empty["identity_types"]

    assert client.put("/api/documents/emergency", json={"fields": {"name": "Alex"}}).status_code == 422
    assert client.put("/api/documents/autre", json={"fields": {"name": "Alex"}}).status_code == 404
    saved = client.put("/api/documents/identity", json={"fields": {"doc_type": "passport", "number": "12AB34567"}, "expires_on": "2030-05-01"}).json()
    assert saved["label"] == "Passeport" and saved["status"] == "valid"

    stored = session.scalars(select(AthleteDocument)).one()
    assert b"12AB34567" not in stored.fields_encrypted

    assert client.put("/api/documents/emergency/files/front", content=PNG).status_code == 404
    assert client.put("/api/documents/identity/files/front", content=b"texte").status_code == 415
    info = client.put("/api/documents/identity/files/front?file_name=recto.png", content=PNG).json()
    assert info == {"side": "front", "file_name": "recto.png", "content_type": "image/png", "size_bytes": len(PNG)}
    assert PNG not in session.scalars(select(AthleteDocumentFile)).one().data_encrypted
    downloaded = client.get("/api/documents/identity/files/front?download=true")
    assert downloaded.content == PNG and "attachment" in downloaded.headers["content-disposition"]
    assert client.get("/api/documents").json()["identity"]["files"][0]["side"] == "front"

    assert client.delete("/api/documents/identity/files/front").status_code == 204
    assert client.get("/api/documents/identity/files/front").status_code == 404
    client.put("/api/documents/identity/files/back", content=PNG)
    assert client.delete("/api/documents/identity").status_code == 204
    assert session.scalars(select(AthleteDocumentFile)).all() == []
    assert client.get("/api/documents").json()["identity"] is None


def test_notification_envoyee_une_fois():
    client, session, user = _client()
    client.put("/api/documents/licence", json={"fields": {"federation": "FFA", "number": "123"}, "expires_on": "2027-01-15"})
    assert send_document_alerts(session, now=MORNING) == 1
    assert send_document_alerts(session, now=MORNING) == 0
    notification = session.scalars(select(Notification)).one()
    assert notification.user_id == user.id and notification.url == "/profile/documents"
    assert notification.title == "Licence FFA : fin dans un mois"
    assert send_document_alerts(session, now=MORNING.replace(hour=5)) == 0


def test_photo_avant_les_informations():
    """La photo d'une carte d'identité peut venir avant son numéro : document créé, à compléter."""
    client, _, _ = _client()
    assert client.put("/api/documents/identity/files/back?file_name=verso.jpg", content=PNG).status_code == 200
    identity = client.get("/api/documents").json()["identity"]
    assert identity["label"] == "Carte d'identité" or identity["fields"]["doc_type"] == "id_card"
    assert [file["side"] for file in identity["files"]] == ["back"]
    assert client.put("/api/documents/licence/files/front", content=PNG).status_code == 200


def test_fichier_trop_lourd_refuse():
    client, _, _ = _client()
    trop = PNG + b"0" * (8 * 1024 * 1024)
    assert client.put("/api/documents/identity/files/front", content=trop).status_code == 413
