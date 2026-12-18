"""Notification « Joyeux anniversaire » le jour de l'anniversaire."""

from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Notification
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services.birthday import (
    BIRTHDAY_TITLE,
    birthday_body,
    is_birthday,
    send_birthday_wishes,
)
from opencoach.services.notification_preferences import update_preferences

# 9 h 15 à Paris en hiver = 8 h 15 UTC.
MORNING = datetime(2026, 12, 18, 8, 15, tzinfo=timezone.utc)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _athlete(db, birth_date, first_name="Camille"):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    db.add(AthleteProfile(id=uuid4(), user_id=user.id, first_name=first_name, birth_date=birth_date))
    db.commit()
    return user


def test_envoyee_une_seule_fois_le_jour_meme(db):
    user = _athlete(db, date(1990, 12, 18))
    _athlete(db, date(1990, 12, 19))
    _athlete(db, None)

    assert send_birthday_wishes(db, now=MORNING) == 1
    assert send_birthday_wishes(db, now=MORNING.replace(hour=15)) == 0

    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == user.id
    assert notification.title == BIRTHDAY_TITLE
    assert "Camille" in notification.body
    assert "36 ans" in notification.body
    assert notification.url == "/profile"


@pytest.mark.parametrize("hour_utc", [5, 7, 20])
def test_rien_avant_9_h_ni_apres_21_h(db, hour_utc):
    _athlete(db, date(1990, 12, 18))
    assert send_birthday_wishes(db, now=MORNING.replace(hour=hour_utc)) == 0


def test_rien_si_coupee(db):
    user = _athlete(db, date(1990, 12, 18))
    update_preferences(db, user.id, {"birthday": False})
    db.commit()
    assert send_birthday_wishes(db, now=MORNING) == 0


def test_29_fevrier_fete_le_28_hors_annee_bissextile():
    born = date(2000, 2, 29)
    assert is_birthday(born, date(2027, 2, 28))
    assert not is_birthday(born, date(2028, 2, 28))
    assert is_birthday(born, date(2028, 2, 29))


def test_texte_sans_prenom():
    assert birthday_body("", date(1990, 5, 1), date(2027, 5, 1)).startswith("Bon anniversaire ! 37 ans aujourd'hui.")
