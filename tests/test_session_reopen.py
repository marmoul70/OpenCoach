"""Changer la sortie d'une séance déjà validée : la séance redevient à régler."""

from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, SessionExecutionAnalysis, User
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.session import get_db


@pytest.fixture
def setup():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
    profiles = [uuid4(), uuid4()]
    session_id, activity_id = uuid4(), uuid4()
    with factory() as db:
        db.add_all(users)
        db.flush()
        db.add_all([AthleteProfile(id=pid, user_id=user.id) for pid, user in zip(profiles, users)])
        db.add(Activity(
            id=activity_id, athlete_profile_id=profiles[0], provider="test", provider_activity_id="a1",
            name="Sortie", sport_type="Run", start_at=datetime(2027, 3, 10, 9, tzinfo=timezone.utc),
        ))
        db.add(TrainingSessionModel(
            id=session_id, athlete_profile_id=profiles[0], date=date(2027, 3, 10), type="physiological_test",
            sport_type="Run", title="Test", description="", duration_minutes=36, intensity="hard",
            status="completed", activity_id=activity_id,
            prescription={"field_test": "half_cooper", "field_test_applied": True},
        ))
        db.add(SessionExecutionAnalysis(
            id=uuid4(), athlete_profile_id=profiles[0], training_session_id=session_id, activity_id=activity_id,
            goal_type="test", overall_status="completed", objective="", metrics=[], strengths=[],
            attention_points=[], debriefing="", derived_results=[], analyzed_at=datetime.now(timezone.utc),
        ))
        db.commit()
    state = {"profile": profiles[0]}

    def override_db():
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: state["profile"]
    yield TestClient(app), factory, state, session_id, profiles
    app.dependency_overrides.clear()
    engine.dispose()


def test_la_seance_redevient_a_regler(setup):
    client, factory, _state, session_id, _profiles = setup
    response = client.post(f"/api/training-sessions/{session_id}/reopen")
    assert response.status_code == 200
    assert response.json()["status"] == "planned"
    with factory() as db:
        row = db.get(TrainingSessionModel, session_id)
        assert row.activity_id is None
        assert "field_test_applied" not in row.prescription
        assert db.scalar(select(SessionExecutionAnalysis.id)) is None
    # Déjà rouverte : rien à retirer.
    assert client.post(f"/api/training-sessions/{session_id}/reopen").status_code == 409


def test_jamais_la_seance_d_un_autre(setup):
    client, factory, state, session_id, profiles = setup
    state["profile"] = profiles[1]
    assert client.post(f"/api/training-sessions/{session_id}/reopen").status_code == 404
    with factory() as db:
        assert db.get(TrainingSessionModel, session_id).activity_id is not None
