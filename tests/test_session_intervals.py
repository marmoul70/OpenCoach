"""Envoyer une séance à Intervals.icu tout de suite (athlète Garmin, Suunto, Polar…)."""

from datetime import date
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import opencoach.api.session_intervals as module
from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.models.integration_connection import IntegrationConnection
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.session import get_db
from opencoach.services.intervals_workout_sync import WorkoutSyncItem, WorkoutSyncResult, WorkoutSyncStatus

DAY = date(2027, 3, 10)


class FakeSync:
    def __init__(self, status, calls):
        self.status = status
        self.calls = calls

    def sync_period(self, **kwargs):
        self.calls.append(kwargs)
        return WorkoutSyncResult(items=(WorkoutSyncItem(session_id=kwargs["session_id"], status=self.status, error="refus"),))


@pytest.fixture
def setup(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
    profile_ids = [uuid4(), uuid4()]
    profiles = [AthleteProfile(id=pid, user_id=user.id) for pid, user in zip(profile_ids, users)]
    planned, done = uuid4(), uuid4()
    with factory() as db:
        db.add_all(users)
        db.flush()
        db.add_all(profiles)
        for session_id, status in ((planned, "planned"), (done, "completed")):
            db.add(TrainingSessionModel(
                id=session_id, athlete_profile_id=profile_ids[0], date=DAY, type="threshold", sport_type="Run",
                title="Seuil", description="", duration_minutes=60, intensity="hard", status=status,
            ))
        db.commit()
    state = {"profile": profile_ids[0], "status": WorkoutSyncStatus.SYNCED, "calls": []}
    monkeypatch.setattr(
        module, "build_intervals_workout_sync_service",
        lambda **_: FakeSync(state["status"], state["calls"]),
    )

    def override_db():
        with factory() as session:
            yield session

    def connect():
        with factory() as db:
            db.add(IntegrationConnection(
                id=uuid4(), athlete_profile_id=profile_ids[0], provider="intervals", enabled=True,
                config={}, encrypted_secret=b"x",
            ))
            db.commit()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: state["profile"]
    yield TestClient(app), state, planned, done, profile_ids, connect
    app.dependency_overrides.clear()
    engine.dispose()


def test_sans_intervals_relie_rien_n_est_envoye(setup):
    client, state, planned, _done, _profiles, _connect = setup
    response = client.post(f"/api/training-sessions/{planned}/intervals")
    assert response.status_code == 409
    assert "Réglages" in response.json()["detail"]
    assert state["calls"] == []


def test_envoie_seulement_cette_seance(setup):
    client, state, planned, done, profiles, connect = setup
    connect()
    response = client.post(f"/api/training-sessions/{planned}/intervals")
    assert response.status_code == 200
    assert response.json()["message"] == "Séance envoyée à Intervals.icu."
    assert state["calls"] == [{
        "athlete_profile_id": profiles[0], "start_date": DAY, "end_date": DAY, "session_id": planned,
    }]
    # Une séance faite ne part pas.
    assert client.post(f"/api/training-sessions/{done}/intervals").status_code == 409
    # Un autre athlète ne voit pas la séance.
    state["profile"] = profiles[1]
    assert client.post(f"/api/training-sessions/{planned}/intervals").status_code == 404


def test_echec_d_intervals_dit_pourquoi(setup):
    client, state, planned, _done, _profiles, connect = setup
    connect()
    state["status"] = WorkoutSyncStatus.FAILED
    response = client.post(f"/api/training-sessions/{planned}/intervals")
    assert response.status_code == 502
    assert "refus" in response.json()["detail"]
