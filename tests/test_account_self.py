import io
import json
import uuid
import zipfile
from datetime import date, datetime

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.user_credentials import hash_pin
from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, Race, User
from opencoach.database.models.athlete_document import AthleteDocument, AthleteDocumentFile
from opencoach.database.models.invitation import Invitation
from opencoach.database.session import get_db
from opencoach.security import SecretCipher

ME = uuid.UUID("00000000-0000-0000-0000-000000000001")
PIN = "482915"


@pytest.fixture
def world(monkeypatch):
    key = Fernet.generate_key().decode()
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", key)
    cipher = SecretCipher(key)
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    other = uuid.uuid4()
    with factory() as db:
        for user_id, name in ((ME, "camille"), (other, "alex")):
            pin_hash, pin_salt = hash_pin(PIN)
            db.add(User(id=user_id, email=f"{name}@example.test", username=name, pin_hash=pin_hash, pin_salt=pin_salt))
            db.flush()
            profile = AthleteProfile(id=uuid.uuid4(), user_id=user_id, first_name=name.title())
            db.add(profile)
            db.flush()
            db.add(Activity(
                id=uuid.uuid4(), athlete_profile_id=profile.id, provider="fit", provider_activity_id=f"{name}-1",
                name=f"Sortie de {name}", sport_type="Course", start_at=datetime(2026, 12, 20, 8),
                moving_time_seconds=3600, elapsed_time_seconds=3600, distance_m=10000,
            ))
            db.add(Race(
                id=uuid.uuid4(), athlete_profile_id=profile.id, date=date(2027, 4, 25), name=f"Course de {name}",
                race_type="trail", priority="primary", distance_km=20, status="planned",
            ))
            document = AthleteDocument(
                id=uuid.uuid4(), athlete_profile_id=profile.id, kind="licence",
                fields_encrypted=cipher.encrypt_bytes(json.dumps({"number": f"X123-{name}"}).encode()),
            )
            db.add(document)
            db.flush()
            db.add(AthleteDocumentFile(
                id=uuid.uuid4(), document_id=document.id, side="front", file_name="licence.png",
                content_type="image/png", size_bytes=4, data_encrypted=cipher.encrypt_bytes(b"\x89PNG"),
            ))
        db.add(Invitation(
            id=uuid.uuid4(), email="camille@example.test", token_hash="h" * 64, user_id=ME,
            expires_at=datetime(2027, 1, 1), created_at=datetime(2026, 12, 1),
        ))
        db.commit()
    app = create_app()

    def database():
        session = factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = database
    return {"client": TestClient(app), "factory": factory, "other": other}


def test_export_contient_mes_donnees_et_seulement_les_miennes(world):
    job = world["client"].post("/api/account/export")
    assert job.status_code == 202
    assert job.json()["status"] == "done" and job.json()["has_file"] is True
    assert world["client"].get(f"/api/jobs/{job.json()['id']}").json()["status"] == "done"
    response = world["client"].get(f"/api/jobs/{job.json()['id']}/file")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    assert "opencoach-mes-donnees-" in response.headers["content-disposition"]
    archive = zipfile.ZipFile(io.BytesIO(response.content))
    names = set(archive.namelist())
    assert {"LISEZMOI.txt", "users.json", "athlete_profiles.json", "activities.json", "races.json"} <= names
    everything = "".join(archive.read(name).decode(errors="ignore") for name in names if name.endswith(".json"))
    assert "Sortie de camille" in everything and "Course de camille" in everything
    assert "alex" not in everything
    users = json.loads(archive.read("users.json"))
    assert users[0]["username"] == "camille"
    assert not {"pin_hash", "pin_salt", "session_version"} & set(users[0])
    documents = json.loads(archive.read("athlete_documents.json"))
    assert documents[0]["fields"] == {"number": "X123-camille"} and "fields_encrypted" not in documents[0]
    photos = [name for name in names if name.startswith("documents/")]
    assert len(photos) == 1 and archive.read(photos[0]) == b"\x89PNG"


def _counts(factory, user_id):
    with factory() as db:
        profile = db.scalar(select(AthleteProfile.id).where(AthleteProfile.user_id == user_id))
        return (
            db.scalar(select(func.count()).select_from(User).where(User.id == user_id)),
            db.scalar(select(func.count()).select_from(Activity).where(Activity.athlete_profile_id == profile)) if profile else 0,
        )


def test_suppression_demande_le_pin_puis_efface_tout(world):
    client, factory = world["client"], world["factory"]
    assert client.post("/api/account/delete", json={"pin": "000000", "confirm": True}).status_code == 401
    assert client.post("/api/account/delete", json={"pin": PIN, "confirm": False}).status_code == 422
    assert _counts(factory, ME) == (1, 1)
    response = client.post("/api/account/delete", json={"pin": PIN, "confirm": True})
    assert response.status_code == 204
    assert "opencoach_session" in response.headers.get("set-cookie", "") or "set-cookie" in response.headers
    assert _counts(factory, ME) == (0, 0)
    with factory() as db:
        assert db.scalar(select(func.count()).select_from(Invitation)) == 0
        assert db.scalar(select(func.count()).select_from(AthleteDocumentFile)) == 1
    assert _counts(factory, world["other"]) == (1, 1)


def test_le_seul_administrateur_ne_peut_pas_se_supprimer(world):
    factory = world["factory"]
    with factory() as db:
        db.get(User, ME).is_admin = True
        db.commit()
    response = world["client"].post("/api/account/delete", json={"pin": PIN, "confirm": True})
    assert response.status_code == 409 and "seul administrateur" in response.json()["detail"]
    with factory() as db:
        db.get(User, world["other"]).is_admin = True
        db.commit()
    assert world["client"].post("/api/account/delete", json={"pin": PIN, "confirm": True}).status_code == 204
