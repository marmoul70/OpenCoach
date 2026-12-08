"""Séances passées restées « prévues » (encart « À régler »)."""

from datetime import date, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.api.coaching.outlook import list_pending_sessions
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.models.user import User

TODAY = date(2026, 12, 8)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_seules_les_seances_passees_non_reglees(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.flush()

    def add(days_ago, title, *, type_="aerobic_easy", status="planned"):
        db.add(
            TrainingSession(
                id=uuid4(),
                athlete_profile_id=profile.id,
                date=TODAY - timedelta(days=days_ago),
                type=type_,
                sport_type="Run",
                title=title,
                description="",
                duration_minutes=45,
                intensity="easy",
                status=status,
            )
        )

    add(4, "Endurance facile")
    add(2, "Fractionné", type_="vo2max")
    add(3, "Faite", status="completed")
    add(1, "Pas faite", status="skipped")
    add(1, "Repos", type_="rest")
    add(1, "Bonus", type_="supplementary")
    add(0, "Aujourd'hui")
    add(9, "Trop ancienne")
    db.flush()

    titles = [item.title for item in list_pending_sessions(db, profile.id, TODAY)]

    assert titles == ["Endurance facile", "Fractionné"]
