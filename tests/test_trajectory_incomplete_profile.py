"""Trajectoire : un profil sans jour d'entraînement ne fait plus planter Aujourd'hui ni le Plan."""

from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.api.coaching.dependencies import get_weekly_planning_context_builder
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.generation.context import WeeklyPlanningContextError
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, Race, User
from opencoach.database.session import get_db


class _IncompleteProfileBuilder:
    def build(self, **_kwargs):
        raise WeeklyPlanningContextError("Aucun jour d'entraînement n'est disponible dans le profil.")


def test_profil_incomplet_sans_erreur_500():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        user = User(id=uuid4(), email="camille@example.test")
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(user)
        db.flush()
        db.add(profile)
        db.add(Race(
            id=uuid4(), athlete_profile_id=profile.id, date=date.today() + timedelta(days=60),
            name="Course A", race_type="trail", distance_km=30, priority="primary", status="planned",
        ))
        db.commit()

        def override_db():
            with factory() as session:
                yield session

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
        app.dependency_overrides[get_weekly_planning_context_builder] = lambda: _IncompleteProfileBuilder()
        try:
            response = TestClient(app).get("/api/coach/trajectory")
        finally:
            app.dependency_overrides.clear()
    engine.dispose()
    assert response.status_code == 200
    assert response.json() is None
