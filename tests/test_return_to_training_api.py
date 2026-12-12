from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.api.coaching.dependencies import get_athlete_constraint_planning_service
from opencoach.api.coaching.return_to_training import get_today
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, TrainingSession, User
from opencoach.database.repositories import SqlAthleteConstraintRepository
from opencoach.database.session import get_db


TODAY = date(2026, 12, 8)


class _FakePlanningService:
    """Enregistre la contrainte sans régénérer la semaine."""

    def __init__(self, db):
        self.repository = SqlAthleteConstraintRepository(db)
        self.saved = 0

    def save(self, *, athlete_profile_id, constraint, reference_date):
        self.saved += 1
        return self.repository.save_constraint(athlete_profile_id, constraint)


def _client(clock):
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    other = AthleteProfile(id=uuid4(), user_id=user.id)

    service = _FakePlanningService(db)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    app.dependency_overrides[get_athlete_constraint_planning_service] = lambda: service
    app.dependency_overrides[get_today] = lambda: clock["today"]
    return TestClient(app), service, app, other


def test_declare_recover_and_complete_return():
    clock = {"today": TODAY}
    client, service, app, _ = _client(clock)
    base = "/api/coach/return-to-training"

    assert client.get(base).json() == {"plan": None}

    response = client.post(f"{base}/declare", json={
        "kind": "injury",
        "start_date": (TODAY - timedelta(days=9)).isoformat(),
        "expected_end_date": (TODAY + timedelta(days=2)).isoformat(),
        "notes": "Mollet droit",
    })
    assert response.status_code == 201
    plan = response.json()["plan"]
    assert plan["status"] == "stopped"
    assert plan["notes"] == "Mollet droit"
    constraint_id = plan["constraint_id"]

    plan = client.post(f"{base}/{constraint_id}/recovered").json()["plan"]
    assert plan["status"] == "returning"
    assert plan["end_date"] == (TODAY - timedelta(days=1)).isoformat()
    assert plan["current_step"] == 0
    assert plan["requires_clearance"] is True
    assert service.saved == 2

    # Trop tôt pour valider le palier.
    assert client.post(f"{base}/{constraint_id}/step", json={"ok": True}).status_code == 409

    for step in range(3):
        clock["today"] += timedelta(days=6)
        plan = client.post(f"{base}/{constraint_id}/step", json={"ok": True}).json()["plan"]
    assert plan["status"] == "final_check"

    plan = client.post(f"{base}/{constraint_id}/final-check", json={
        "symptoms_free": True, "feels_ready": True, "clearance_confirmed": True,
    }).json()["plan"]
    assert plan["status"] == "completed"
    assert client.get(base).json()["plan"]["status"] == "completed"

    clock["today"] += timedelta(days=10)
    assert client.get(base).json() == {"plan": None}
    app.dependency_overrides.clear()


def test_validation_errors_and_privacy():
    clock = {"today": TODAY}
    client, _, app, _ = _client(clock)
    base = "/api/coach/return-to-training"

    assert client.post(f"{base}/declare", json={
        "kind": "illness",
        "start_date": (TODAY + timedelta(days=1)).isoformat(),
        "expected_end_date": (TODAY + timedelta(days=3)).isoformat(),
    }).status_code == 422
    assert client.post(f"{base}/{uuid4()}/recovered").status_code == 404

    plan = client.post(f"{base}/declare", json={
        "kind": "illness",
        "start_date": TODAY.isoformat(),
        "expected_end_date": (TODAY + timedelta(days=2)).isoformat(),
    }).json()["plan"]
    extended = client.post(f"{base}/{plan['constraint_id']}/extend", json={
        "end_date": (TODAY + timedelta(days=5)).isoformat(),
    }).json()["plan"]
    assert extended["end_date"] == (TODAY + timedelta(days=5)).isoformat()
    assert client.post(f"{base}/{plan['constraint_id']}/final-check", json={
        "symptoms_free": True, "feels_ready": True,
    }).status_code == 409
    app.dependency_overrides.clear()


def test_stop_cancels_sessions_left_in_the_plan():
    """Une séance envoyée à COROS n'est pas retirée par le recalcul du plan."""
    client, service, app, _ = _client({"today": TODAY})
    db = service.repository.session
    profile_id = app.dependency_overrides[get_current_athlete_profile_id]()
    rows = [
        TrainingSession(
            id=uuid4(), athlete_profile_id=profile_id, date=TODAY + timedelta(days=offset),
            type="threshold", sport_type="Run", title="Seuil", description="", duration_minutes=50,
            intensity="hard", status="planned", coros_workout_id="42", coros_sync_status="synced",
        )
        for offset in (0, 2, 5)
    ]
    db.add_all(rows)
    db.commit()

    response = client.post("/api/coach/return-to-training/declare", json={
        "kind": "illness",
        "start_date": TODAY.isoformat(),
        "expected_end_date": (TODAY + timedelta(days=3)).isoformat(),
    })

    assert response.status_code == 201
    assert [row.status for row in rows] == ["skipped", "skipped", "planned"]
    app.dependency_overrides.clear()
