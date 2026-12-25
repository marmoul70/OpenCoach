import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.session import get_db
from opencoach.services.legal import TERMS_VERSION

ME = uuid.UUID("00000000-0000-0000-0000-000000000001")


@pytest.fixture
def world():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    with factory() as db:
        db.add(User(id=ME, email="camille@example.test", username="camille", is_admin=True))
        db.flush()
        db.add(AthleteProfile(id=uuid.uuid4(), user_id=ME, first_name="Camille"))
        db.commit()
    app = create_app()

    def database():
        session = factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = database
    return {"client": TestClient(app), "factory": factory}


def test_page_publique_et_reglage_admin(world):
    client = world["client"]
    info = client.get("/api/legal").json()
    assert info == {"controller_name": "", "contact_email": "", "version": TERMS_VERSION, "updated_on": "2026-12-25"}
    bad = client.put("/api/admin/legal", json={"controller_name": "Alex Martin", "contact_email": "pas-une-adresse"})
    assert bad.status_code == 422 and "adresse e-mail" in bad.json()["detail"]
    saved = client.put("/api/admin/legal", json={"controller_name": "  Alex   Martin ", "contact_email": "alex@example.test"})
    assert saved.status_code == 200 and saved.json()["controller_name"] == "Alex Martin"
    assert client.get("/api/legal").json()["contact_email"] == "alex@example.test"


def test_reglage_reserve_a_l_admin(world):
    with world["factory"]() as db:
        db.get(User, ME).is_admin = False
        db.commit()
    response = world["client"].put("/api/admin/legal", json={"controller_name": "X", "contact_email": "x@example.test"})
    assert response.status_code == 403


def test_consentement_du_compte(world):
    client = world["client"]
    state = client.get("/api/account/terms").json()
    assert state["accepted"] is False and state["accepted_version"] is None
    assert client.post("/api/account/terms", json={"version": TERMS_VERSION + 1}).status_code == 409
    accepted = client.post("/api/account/terms", json={"version": TERMS_VERSION}).json()
    assert accepted["accepted"] is True and accepted["accepted_at"]
    assert client.get("/api/account/terms").json()["accepted_version"] == TERMS_VERSION


def test_page_publique_sans_session():
    from opencoach.authentication.middleware import PUBLIC_PATHS

    assert "/api/legal" in PUBLIC_PATHS


def test_nouvelle_version_a_accepter_de_nouveau(world):
    from datetime import datetime

    with world["factory"]() as db:
        user = db.get(User, ME)
        user.terms_version, user.terms_accepted_at = TERMS_VERSION - 1, datetime(2026, 12, 1)
        db.commit()
    state = world["client"].get("/api/account/terms").json()
    assert state["accepted"] is False and state["accepted_version"] == TERMS_VERSION - 1
