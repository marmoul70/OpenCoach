"""Échanger une séance planifiée contre une autre de la bibliothèque."""

from datetime import date
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.models.user import User
from opencoach.planning.sessions.athlete_swap import is_athlete_swap
from opencoach.services.session_swap import SessionSwapError, SessionSwapService, main_summary

TUESDAY = date(2026, 12, 15)


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _setup(db, type_="threshold", title="Seuil", status="planned"):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.flush()
    row = TrainingSession(
        id=uuid4(),
        athlete_profile_id=profile.id,
        date=TUESDAY,
        type=type_,
        sport_type="Run",
        title=title,
        description="Séance prévue.",
        duration_minutes=55,
        intensity="threshold",
        status=status,
        planning_key="2026-12-14:session-1-threshold",
        planning_importance="key",
    )
    db.add(row)
    db.commit()
    service = SessionSwapService(
        db=db,
        athlete_profile_id=profile.id,
        physiology_provider=lambda _day: None,
        today=lambda: date(2026, 12, 14),
    )
    return service, row


def test_options_variantes_puis_seances_voisines_jamais_plus_dures(db):
    service, row = _setup(db)
    options = service.options(row.id)

    kinds = [option.kind for option in options]
    assert kinds.count("variant") >= 2
    assert {option.session.type for option in options if option.kind == "neighbour"} <= {
        "uphill_threshold", "aerobic_endurance", "aerobic_easy",
    }
    summaries = [(option.session.type, main_summary(option.session)) for option in options]
    assert len(set(summaries)) == len(summaries)
    assert all(option.session.duration_minutes <= 60 for option in options)


def test_options_sans_les_repetitions_deja_prevues_dans_la_semaine(db):
    from opencoach.services.session_preferences import (
        planned_work_seconds,
        prescribed_work_seconds,
    )

    service, row = _setup(db)
    lengths = [
        prescribed_work_seconds(option.session.prescription)
        for option in service.options(row.id)
    ]
    taken = next(length for length in lengths if length)
    (seconds,) = taken
    other = TrainingSession(
        id=uuid4(), athlete_profile_id=row.athlete_profile_id,
        date=date(2026, 12, 17), type="aerobic_endurance", sport_type="Run",
        title="Seuil 1", description="x", duration_minutes=40, intensity="easy",
        status="planned",
        prescription={"work_structure": {"intervals": [
            {"repetitions": 2, "work_duration": seconds, "work_unit": "seconds"},
        ]}},
    )
    db.add(other)
    db.commit()

    options = service.options(row.id)
    assert options
    assert not any(
        taken & prescribed_work_seconds(option.session.prescription) for option in options
    )
    # Semaine refaite : seule une séance gardée telle quelle compte.
    pid = row.athlete_profile_id
    assert planned_work_seconds(db, pid, TUESDAY, kept_only=True) == frozenset()
    other.status = "completed"
    db.commit()
    assert planned_work_seconds(db, pid, TUESDAY, kept_only=True) == taken


def test_echange_applique_et_marque(db):
    service, row = _setup(db)
    option = service.options(row.id)[-1]

    saved = service.apply(row.id, option.key)

    assert saved.type == option.session.type
    assert saved.date == TUESDAY
    assert saved.planning_key == "2026-12-14:session-1-threshold"
    assert is_athlete_swap(saved)
    assert saved.prescription["athlete_swap"]["original_type"] == "threshold"


def test_seance_realisee_ou_passee_non_echangeable(db):
    service, row = _setup(db, status="completed")
    with pytest.raises(SessionSwapError):
        service.options(row.id)
    service.today = lambda: date(2026, 12, 20)
    with pytest.raises(SessionSwapError):
        service.options(row.id)


def test_option_inconnue_refusee(db):
    service, row = _setup(db)
    with pytest.raises(SessionSwapError):
        service.apply(row.id, "vo2max:99")


def test_api_options_et_refus():
    from fastapi.testclient import TestClient

    from opencoach.api import session_swap as api
    from opencoach.api.app import create_app

    class Fake:
        def options(self, session_id):
            raise SessionSwapError("Cette séance est passée.")

    app = create_app()
    app.dependency_overrides[api._service] = lambda: Fake()
    response = TestClient(app).get(f"/api/training-sessions/{uuid4()}/swap-options")
    assert response.status_code == 409
    assert response.json()["detail"] == "Cette séance est passée."
