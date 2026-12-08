"""Rappel de check-in du matin."""

from datetime import date, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.coaching.checkin_reminder import (
    ReminderSession,
    ReminderSignal,
    build_checkin_reminder,
    send_checkin_reminder_if_needed,
)
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Notification, TrainingSession, WellnessDaily
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User

LOW_HRV = (
    ReminderSignal("hrv", "warning"),
    ReminderSignal("resting_hr", "normal"),
    ReminderSignal("training_load", "warning"),
)
INTERVALS = ReminderSession("Fractionné", "vo2max", "planned")


def test_rappel_quand_nuit_difficile_et_seance_exigeante():
    reminder = build_checkin_reminder(
        signals=LOW_HRV, sessions=(INTERVALS,), has_checkin=False
    )
    assert reminder is not None
    assert reminder.url == "/feeling"
    assert reminder.body.startswith(
        "Ce matin, ta VFC est basse, et « Fractionné » est prévue."
    )


def test_plusieurs_signaux():
    reminder = build_checkin_reminder(
        signals=(
            ReminderSignal("hrv", "warning"),
            ReminderSignal("sleep_duration", "critical"),
        ),
        sessions=(INTERVALS,),
        has_checkin=False,
    )
    assert "ta VFC est basse et ta nuit a été courte" in reminder.body


@pytest.mark.parametrize(
    "signals, sessions, has_checkin",
    [
        # Check-in déjà rempli.
        (LOW_HRV, (INTERVALS,), True),
        # Footing facile : pas d'enjeu.
        (LOW_HRV, (ReminderSession("Endurance", "aerobic_easy", "planned"),), False),
        # Séance déjà faite.
        (LOW_HRV, (ReminderSession("Fractionné", "vo2max", "completed"),), False),
        # Nuit normale (la charge seule ne suffit pas).
        ((ReminderSignal("hrv", "normal"), ReminderSignal("training_load", "warning")), (INTERVALS,), False),
        # Pas de séance.
        (LOW_HRV, (), False),
    ],
)
def test_pas_de_rappel(signals, sessions, has_checkin):
    assert build_checkin_reminder(
        signals=signals, sessions=sessions, has_checkin=has_checkin
    ) is None


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_envoi_une_seule_fois_par_jour(db):
    today = date(2026, 12, 8)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.flush()
    for days_ago in range(0, 21):
        db.add(
            WellnessDaily(
                id=uuid4(),
                athlete_profile_id=profile.id,
                provider="coros",
                date=today - timedelta(days=days_ago),
                hrv=28.0 if days_ago == 0 else 50.0,
                resting_hr=52,
                sleep_seconds=28000,
                sleep_score=85.0,
                fitness_ctl=50.0,
                fatigue_atl=50.0,
            )
        )
    db.add(
        TrainingSession(
            id=uuid4(),
            athlete_profile_id=profile.id,
            date=today,
            type="threshold",
            sport_type="Run",
            title="Seuil",
            description="",
            duration_minutes=60,
            intensity="hard",
            status="planned",
        )
    )
    db.commit()

    kwargs = dict(athlete_profile_id=profile.id, user_id=user.id, today=today)
    assert send_checkin_reminder_if_needed(db, **kwargs) is True
    assert send_checkin_reminder_if_needed(db, **kwargs) is False

    [notification] = db.scalars(select(Notification)).all()
    assert notification.title == "Comment tu te sens ?"
    assert "ta VFC est basse" in notification.body
