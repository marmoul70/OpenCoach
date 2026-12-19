"""Préparation des caches au démarrage : calcule sans planter, jamais en test."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


def test_warm_caches_fills_previews(monkeypatch) -> None:
    from opencoach.database import session as session_module
    from opencoach.database.base import Base
    from opencoach.database.models import Activity, ActivityStream, AthleteProfile, User
    from opencoach.services import activity_previews, cache_warmup

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    with factory() as db:
        user = User(id=uuid4(), email="essai@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        activity = Activity(
            athlete_profile_id=profile.id, provider="coros", provider_activity_id="1",
            name="Sortie", sport_type="Course extérieure", start_at=datetime(2026, 12, 1, 8),
        )
        db.add(activity)
        db.flush()
        for kind, data in (("latitude", [48.0, 48.001, 48.002]), ("longitude", [6.0, 6.001, 6.002])):
            db.add(ActivityStream(activity_id=activity.id, stream_type=kind, data=data))
        activity_id = str(activity.id)
        db.commit()

    monkeypatch.setattr(session_module, "SessionLocal", factory)
    cache_warmup.warm_caches()
    assert activity_id in activity_previews._cache
    engine.dispose()


def test_never_started_during_tests(monkeypatch) -> None:
    from opencoach.services import cache_warmup

    started = []
    monkeypatch.setattr(cache_warmup, "Thread", lambda **kwargs: started.append(kwargs))
    cache_warmup.start_cache_warmup()
    assert started == []
