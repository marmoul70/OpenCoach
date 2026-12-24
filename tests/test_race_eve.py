from datetime import date, datetime, time, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Notification, Race
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services.notification_preferences import update_preferences
from opencoach.services.race_eve import send_race_eve_notifications

EVENING = datetime(2027, 3, 13, 18, 30, tzinfo=timezone.utc)  # 19 h 30 à Paris


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _race(db, *, day=date(2027, 3, 14), status="planned", start=time(9, 30)):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille", weight_kg=65)
    db.add(profile)
    db.flush()
    race = Race(
        id=uuid4(), athlete_profile_id=profile.id, date=day, name="Trail des Sapins", location="Ville",
        race_type="trail", priority="primary", distance_km=25, elevation_gain_m=900, status=status, start_time=start,
    )
    db.add(race)
    db.commit()
    return user, race


def test_la_veille_au_soir_une_seule_fois(db):
    user, race = _race(db)
    _race(db, day=date(2027, 3, 15))
    _race(db, status="dns")
    assert send_race_eve_notifications(db, now=EVENING) == 1
    assert send_race_eve_notifications(db, now=EVENING) == 0
    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == user.id
    assert notification.title == "Demain : Trail des Sapins"
    assert notification.body.startswith("Départ à 9 h 30.")
    assert "Dîner vers" in notification.body
    assert notification.url == f"/races/{race.id}?panel=eve"


@pytest.mark.parametrize("hour_utc", [15, 20])
def test_hors_de_la_soiree(db, hour_utc):
    _race(db)
    assert send_race_eve_notifications(db, now=EVENING.replace(hour=hour_utc)) == 0


def test_coupee_dans_les_reglages(db):
    user, _ = _race(db)
    update_preferences(db, user.id, {"race_eve": False})
    db.commit()
    assert send_race_eve_notifications(db, now=EVENING) == 0
