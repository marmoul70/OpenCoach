"""Supprimer une séance en plus, et réunir deux séances qui portent la même sortie."""

from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.api.training_sessions import _free_activity
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, SessionExecutionAnalysis, User
from opencoach.database.models.training_session import TrainingSession as SessionModel
from opencoach.database.session import get_db
from opencoach.training.load_estimation import normalize_intensity

DAY = date(2027, 3, 10)


def _session(profile, **values):
    fields = dict(
        id=uuid4(), athlete_profile_id=profile, date=DAY, type="supplementary", sport_type="strength",
        title="Renfo", description="", duration_minutes=20, intensity="easy", status="completed",
    )
    fields.update(values)
    return SessionModel(**fields)


@pytest.fixture
def setup():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
    profiles = [uuid4(), uuid4()]
    activity_id = uuid4()
    with factory() as db:
        db.add_all(users)
        db.flush()
        db.add_all([AthleteProfile(id=pid, user_id=user.id) for pid, user in zip(profiles, users)])
        db.add(Activity(
            id=activity_id, athlete_profile_id=profiles[0], provider="test", provider_activity_id="a1",
            name="Renfo bras et abdo", sport_type="Strength", start_at=datetime(2027, 3, 10, 9, tzinfo=timezone.utc),
        ))
        db.commit()
    state = {"profile": profiles[0]}

    def override_db():
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: state["profile"]
    yield TestClient(app), factory, state, profiles, activity_id
    app.dependency_overrides.clear()
    engine.dispose()


def _add(factory, row):
    row_id = row.id
    with factory() as db:
        db.add(row)
        db.commit()
    return row_id


def test_extra_session_is_deletable_and_deleted_with_its_debrief(setup):
    client, factory, _, profiles, activity_id = setup
    session_id = _add(factory, _session(profiles[0], activity_id=activity_id))
    with factory() as db:
        db.add(SessionExecutionAnalysis(
            id=uuid4(), athlete_profile_id=profiles[0], training_session_id=session_id, activity_id=activity_id,
            goal_type="test", overall_status="completed", objective="", metrics=[], strengths=[],
            attention_points=[], debriefing="", derived_results=[], analyzed_at=datetime.now(timezone.utc),
        ))
        db.commit()

    assert client.get(f"/api/training-sessions/{session_id}").json()["deletable"] is True
    assert client.delete(f"/api/training-sessions/{session_id}").status_code == 204

    with factory() as db:
        assert db.get(SessionModel, session_id) is None
        assert db.query(SessionExecutionAnalysis).count() == 0
        assert db.get(Activity, activity_id) is not None  # la sortie reste


def test_programme_and_watch_sessions_are_never_deleted(setup):
    client, factory, _, profiles, _ = setup
    programme = _add(factory, _session(profiles[0], type="easy_run", planning_key="2027-W10-1", status="planned"))
    on_watch = _add(factory, _session(profiles[0], coros_workout_id="w1", coros_sync_status="synced"))

    assert client.get(f"/api/training-sessions/{programme}").json()["deletable"] is False
    response = client.delete(f"/api/training-sessions/{programme}")
    assert response.status_code == 409
    assert "annule" in response.json()["detail"]
    assert client.delete(f"/api/training-sessions/{on_watch}").status_code == 409
    with factory() as db:
        assert db.get(SessionModel, programme) is not None
        assert db.get(SessionModel, on_watch) is not None


def test_another_athlete_cannot_delete(setup):
    client, factory, state, profiles, _ = setup
    session_id = _add(factory, _session(profiles[0]))
    state["profile"] = profiles[1]
    assert client.delete(f"/api/training-sessions/{session_id}").status_code == 404
    with factory() as db:
        assert db.get(SessionModel, session_id) is not None


def test_choosing_an_activity_merges_the_extra_session_that_only_carried_it(setup):
    _, factory, _, profiles, activity_id = setup
    guided = _add(factory, _session(profiles[0], type="strength", prescription={"generated_strength": True}))
    holder = _add(factory, _session(profiles[0], activity_id=activity_id))
    with factory() as db:
        _free_activity(db, profiles[0], guided, activity_id)
        db.commit()
    with factory() as db:
        assert db.get(SessionModel, holder) is None
        assert db.get(SessionModel, guided) is not None


def test_an_activity_on_a_programme_session_is_refused(setup):
    _, factory, _, profiles, activity_id = setup
    guided = _add(factory, _session(profiles[0], type="strength"))
    _add(factory, _session(profiles[0], type="strength", planning_key="2027-W10-3", activity_id=activity_id, title="Renfo du plan"))
    with factory() as db, pytest.raises(HTTPException) as error:
        _free_activity(db, profiles[0], guided, activity_id)
    assert error.value.status_code == 409
    assert "Renfo du plan" in error.value.detail


def test_low_intensity_of_older_strength_sessions_is_read_as_easy():
    assert normalize_intensity("low") == "easy"
