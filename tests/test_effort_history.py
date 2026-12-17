"""Lecture de l'historique de course à pied (valeurs inventées)."""

from datetime import date, datetime
from types import SimpleNamespace
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services.effort_history import (
    load_long_run_speed,
    load_past_efforts,
    race_minutes_estimator,
)

TODAY = date(2026, 6, 1)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _profile(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    return profile.id


def _outing(db, pid, start, minutes=210, km=30, gain=900, provider="coros", sport="Trail"):
    db.add(Activity(
        id=uuid4(), athlete_profile_id=pid, provider=provider, provider_activity_id=str(uuid4()),
        sport_type=sport, name="Sortie", start_at=start, elapsed_time_seconds=minutes * 60,
        moving_time_seconds=minutes * 60, distance_m=km * 1000.0, elevation_gain_m=gain,
    ))
    db.commit()


def test_un_seul_exemplaire_et_jamais_la_course_elle_meme(db):
    pid = _profile(db)
    _outing(db, pid, datetime(2026, 4, 1, 8))
    _outing(db, pid, datetime(2026, 4, 1, 8, 2), provider="intervals", sport="TrailRun")
    _outing(db, pid, datetime(2026, 4, 2, 8), sport="Vélo")
    _outing(db, pid, datetime(2025, 4, 1, 8))
    _outing(db, pid, datetime(2026, 5, 20, 8))
    _outing(db, _profile(db), datetime(2026, 4, 3, 8))

    def days(**options):
        return [item.day for item in load_past_efforts(db, athlete_profile_id=pid, today=TODAY, **options)]

    assert sorted(days()) == [date(2026, 4, 1), date(2026, 5, 20)]
    assert days(before=date(2026, 5, 20)) == [date(2026, 4, 1)]


def test_duree_attendue_pour_preparer_une_course(db):
    pid = _profile(db)
    race = SimpleNamespace(distance_km=40.0, elevation_gain_m=1200.0, date=date(2026, 8, 1))
    # Rien de comparable : la préparation garde son barème.
    assert race_minutes_estimator(db, athlete_profile_id=pid, today=TODAY)(race) is None
    for day in (1, 8, 15):
        _outing(db, pid, datetime(2026, 4, day, 8))
    assert 270 < race_minutes_estimator(db, athlete_profile_id=pid, today=TODAY)(race) < 360
    assert load_long_run_speed(db, athlete_profile_id=pid, today=TODAY) == pytest.approx(39 / 3.5)
