"""Matériel d'une séance sans course : plusieurs objets, seulement les siens."""

from datetime import date
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.models.athlete_gear import AthleteGear
from opencoach.database.models.training_session import TrainingSession as SessionModel
from opencoach.database.session import get_db


@pytest.fixture
def setup():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
    profiles = [uuid4(), uuid4()]
    session_id = uuid4()
    gear = {"band": uuid4(), "dumbbell": uuid4(), "other": uuid4()}
    with factory() as db:
        db.add_all(users)
        db.flush()
        db.add_all([AthleteProfile(id=pid, user_id=user.id) for pid, user in zip(profiles, users)])
        db.flush()
        db.add_all([
            AthleteGear(id=gear["band"], athlete_profile_id=profiles[0], category="strength_band", name="Élastique"),
            AthleteGear(id=gear["dumbbell"], athlete_profile_id=profiles[0], category="dumbbell", name="Haltères"),
            AthleteGear(id=gear["other"], athlete_profile_id=profiles[1], category="dumbbell", name="Haltères de B"),
            SessionModel(
                id=session_id, athlete_profile_id=profiles[0], date=date(2027, 3, 10), type="strength_core",
                sport_type="strength", title="Renfo", description="", duration_minutes=30, intensity="easy", status="planned",
            ),
        ])
        db.commit()
    state = {"profile": profiles[0]}

    def override_db():
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: state["profile"]
    yield TestClient(app), factory, state, profiles, session_id, gear
    app.dependency_overrides.clear()


def test_plusieurs_objets_gardes_dans_l_ordre(setup):
    client, _, _, _, session_id, gear = setup
    assert client.get(f"/api/training-sessions/{session_id}/gear").json() == {"gear_ids": []}
    ids = [str(gear["dumbbell"]), str(gear["band"])]
    response = client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": ids + [ids[0]]})
    assert response.status_code == 200
    assert response.json()["gear_ids"] == ids
    assert client.get(f"/api/training-sessions/{session_id}/gear").json()["gear_ids"] == ids


def test_sans_materiel(setup):
    client, _, _, _, session_id, gear = setup
    client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": [str(gear["band"])]})
    assert client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": []}).json() == {"gear_ids": []}


def test_objet_d_un_autre_compte_refuse(setup):
    client, _, _, _, session_id, gear = setup
    response = client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": [str(gear["other"])]})
    assert response.status_code == 404
    assert client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": ["pas-un-id"]}).status_code == 404


def test_seance_d_un_autre_compte(setup):
    client, _, state, profiles, session_id, _ = setup
    state["profile"] = profiles[1]
    assert client.get(f"/api/training-sessions/{session_id}/gear").status_code == 404
    assert client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": []}).status_code == 404


def test_objet_supprime_ignore(setup):
    client, factory, _, _, session_id, gear = setup
    client.put(f"/api/training-sessions/{session_id}/gear", json={"gear_ids": [str(gear["band"]), str(gear["dumbbell"])]})
    with factory() as db:
        db.delete(db.get(AthleteGear, gear["band"]))
        db.commit()
    assert client.get(f"/api/training-sessions/{session_id}/gear").json()["gear_ids"] == [str(gear["dumbbell"])]
