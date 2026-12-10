"""Vignettes des activités gardées en mémoire, recalculées si les flux changent."""

from datetime import datetime
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityDetail, ActivityStream
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services import activity_previews as module


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _activity(db, profile_id, heartrate):
    activity = Activity(
        id=uuid4(),
        athlete_profile_id=profile_id,
        provider="coros",
        provider_activity_id=str(uuid4()),
        sport_type="Run",
        name="Footing",
        start_at=datetime(2026, 12, 1, 8, 0),
        elapsed_time_seconds=3600,
        distance_m=10000.0,
    )
    db.add(activity)
    db.flush()
    db.add(ActivityDetail(activity_id=activity.id))
    db.flush()
    stream = ActivityStream(id=uuid4(), activity_id=activity.id, stream_type="heartrate", data=heartrate)
    db.add(stream)
    db.commit()
    return activity, stream


def test_cache_puis_recalcul_quand_le_flux_change(db, monkeypatch):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    activity, stream = _activity(db, profile.id, [120 + (i % 30) for i in range(300)])

    calls = []
    from opencoach.training import activity_preview

    real = activity_preview.build_activity_preview

    def counting(streams):
        calls.append(1)
        return real(streams)

    monkeypatch.setattr(activity_preview, "build_activity_preview", counting)

    first = module.activity_previews(db, profile.id)
    second = module.activity_previews(db, profile.id)
    assert str(activity.id) in first
    assert first == second
    assert len(calls) == 1

    stream.data = [100 + (i % 50) for i in range(600)]
    db.commit()
    third = module.activity_previews(db, profile.id)
    assert len(calls) == 2
    assert third[str(activity.id)] != first[str(activity.id)]
