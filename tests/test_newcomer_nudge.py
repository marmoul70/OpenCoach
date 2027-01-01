"""« Il te manque une étape » : un seul message à un nouvel athlète."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import IntegrationConnection, Notification, WeeklyTrainingPlan
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services.newcomer_nudge import build_nudge, send_newcomer_nudges
from opencoach.services.notification_preferences import update_preferences

NOON = datetime(2027, 1, 10, 11, 0, tzinfo=timezone.utc)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _account(db, *, days=3, **profile):
    user = User(
        id=uuid4(), email=f"{uuid4()}@example.test",
        created_at=(NOON - timedelta(days=days)).replace(tzinfo=None),
    )
    db.add(user)
    db.flush()
    athlete = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille", **profile)
    db.add(athlete)
    db.commit()
    return user, athlete


def test_une_etape_a_la_fois():
    assert build_nudge(profile_ready=True, watch_linked=True, has_programme=True) is None
    first = build_nudge(profile_ready=False, watch_linked=False, has_programme=False)
    assert first.title.startswith("Encore 3 étapes") and "premier réglage" in first.body
    assert build_nudge(profile_ready=True, watch_linked=False, has_programme=True).url == "/settings?section=coros"
    assert build_nudge(profile_ready=True, watch_linked=True, has_programme=False).url == "/training"


def test_envoye_une_seule_fois(db):
    user, _ = _account(db)
    assert send_newcomer_nudges(db, now=NOON) == 1
    assert send_newcomer_nudges(db, now=NOON + timedelta(days=1)) == 0
    [message] = db.scalars(select(Notification)).all()
    assert message.user_id == user.id


@pytest.mark.parametrize("days", [1, 20])
def test_ni_trop_tot_ni_trop_tard(db, days):
    _account(db, days=days)
    assert send_newcomer_nudges(db, now=NOON) == 0


def test_heures_et_reglage_respectes(db):
    user, _ = _account(db)
    assert send_newcomer_nudges(db, now=NOON.replace(hour=5)) == 0
    update_preferences(db, user.id, {"getting_started": False})
    assert send_newcomer_nudges(db, now=NOON) == 0


def test_rien_quand_tout_est_pret(db):
    _, athlete = _account(db, available_days=[1, 3, 6], weekly_sessions=3)
    db.add(IntegrationConnection(
        athlete_profile_id=athlete.id, provider="intervals", enabled=True, encrypted_secret=b"x",
    ))
    monday = NOON.date() - timedelta(days=6)
    db.add(WeeklyTrainingPlan(
        athlete_profile_id=athlete.id, week_start=monday, week_end=NOON.date(), phase="base",
        week_type="loading", phase_week_index=1, schedule_pressure="normal",
    ))
    db.commit()
    assert send_newcomer_nudges(db, now=NOON) == 0
