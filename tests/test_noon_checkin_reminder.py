"""Rappel de midi quand le ressenti du jour n'est pas renseigné."""

from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Notification
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.daily_checkin import DailyCheckIn
from opencoach.database.models.user import User
from opencoach.services.notification_preferences import (
    preferences_for,
    update_preferences,
)
from opencoach.services.noon_checkin_reminder import (
    NOON_CHECKIN_TITLE,
    send_noon_checkin_reminders,
)

# 12 h 05 à Paris en hiver = 11 h 05 UTC.
NOON = datetime(2026, 12, 8, 11, 5, tzinfo=timezone.utc)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _athlete(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    return user, profile


def test_envoye_une_seule_fois_a_midi_sans_ressenti(db):
    user, _ = _athlete(db)

    assert send_noon_checkin_reminders(db, now=NOON) == 1
    assert send_noon_checkin_reminders(db, now=NOON.replace(minute=50)) == 0

    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == user.id
    assert notification.title == NOON_CHECKIN_TITLE
    assert notification.url == "/feeling"


@pytest.mark.parametrize("hour_utc", [10, 12, 18])
def test_rien_en_dehors_de_midi(db, hour_utc):
    _athlete(db)
    assert send_noon_checkin_reminders(db, now=NOON.replace(hour=hour_utc)) == 0


def test_rien_si_le_ressenti_est_rempli(db):
    _, profile = _athlete(db)
    db.add(
        DailyCheckIn(
            id=uuid4(),
            athlete_profile_id=profile.id,
            date=date(2026, 12, 8),
            energy_rating=4,
            pain_wellness_rating=4,
            illness=False,
            unavailable=False,
            pain_locations=[],
        )
    )
    db.commit()
    assert send_noon_checkin_reminders(db, now=NOON) == 0


def test_rien_si_l_athlete_l_a_coupe(db):
    user, _ = _athlete(db)
    update_preferences(db, user.id, {"checkin_noon": False})
    assert send_noon_checkin_reminders(db, now=NOON) == 0
    assert db.scalars(select(Notification)).all() == []


def test_interrupteur_propose_et_active_par_defaut(db):
    user, _ = _athlete(db)
    assert preferences_for(db, user.id)["checkin_noon"] is True
