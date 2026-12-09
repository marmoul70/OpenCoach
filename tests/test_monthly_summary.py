"""Bilan du mois : contenu et envoi unique."""

from datetime import date, datetime
from types import SimpleNamespace
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.coaching.monthly_summary import FinishedRace, MonthRunning, build_monthly_summary
from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, User
from opencoach.database.models.race import Race
from opencoach.services import monthly_summary as service


def test_summary_text_compares_with_previous_month():
    summary = build_monthly_summary(
        month=11,
        current=MonthRunning(128.4, 2069, 786, 11, longest_km=21.2, longest_name="Sortie longue"),
        previous=MonthRunning(84.0, 464, 499, 10),
        races=(FinishedRace("Trail d'automne", 312),),
        other_minutes=321,
    )
    assert summary.title == "Bilan de novembre : 128 km"
    assert summary.body == (
        "128 km et 2 069 m de D+ en 11 sorties (13 h 06), +53 % de volume par rapport à octobre. "
        "Plus longue sortie : 21 km (Sortie longue). Course : Trail d'automne en 5 h 12. Autres sports : 5 h 21."
    )
    assert summary.url == "/health"


def test_summary_elision_stable_volume_and_empty_month():
    summary = build_monthly_summary(
        month=10, current=MonthRunning(84, 400, 500, 10), previous=MonthRunning(80, 300, 480, 9),
    )
    assert summary.title.startswith("Bilan d'octobre")
    assert "volume stable par rapport à septembre" in summary.body

    only_bike = build_monthly_summary(month=8, current=MonthRunning(0, 0, 0, 0), previous=None, other_minutes=200)
    assert only_bike.title == "Bilan d'août"
    assert only_bike.body == "Aucune sortie de course à pied ce mois-ci. Autres sports : 3 h 20."

    assert build_monthly_summary(month=1, current=MonthRunning(0, 0, 0, 0), previous=None) is None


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
    db.flush()
    return user.id, profile.id


def _activity(db, profile_id, when, *, km, sport="Course extérieure", provider="coros", minutes=60, gain=100):
    db.add(Activity(
        athlete_profile_id=profile_id, provider=provider, provider_activity_id=str(uuid4()), name="Sortie",
        sport_type=sport, start_at=when, distance_m=km * 1000, elevation_gain_m=gain, moving_time_seconds=minutes * 60,
    ))


def test_send_once_on_first_days_of_month(db, monkeypatch):
    user_id, profile_id = _athlete(db)
    other_user, other_profile = _athlete(db)
    _activity(db, profile_id, datetime(2026, 11, 3, 8), km=10)
    _activity(db, profile_id, datetime(2026, 11, 3, 8, 2), km=10, provider="intervals")  # doublon
    _activity(db, profile_id, datetime(2026, 11, 20, 8), km=21, minutes=130, gain=600)
    _activity(db, profile_id, datetime(2026, 11, 22, 8), km=0, sport="Vélo d'intérieur", minutes=45)
    _activity(db, profile_id, datetime(2026, 10, 10, 8), km=20)
    _activity(db, profile_id, datetime(2026, 12, 1, 7), km=8)  # mois en cours : exclu
    _activity(db, other_profile, datetime(2026, 11, 5, 8), km=50)  # autre athlète
    db.add(Race(
        id=uuid4(), athlete_profile_id=profile_id, date=date(2026, 11, 20), name="Trail test", location="",
        race_type="trail", priority="primary", distance_km=21, status="completed", actual_time_minutes=130, notes="",
    ))
    db.commit()

    sent = []

    class _Push:
        def __init__(self, session):
            self.session = session

        def send_training_reminder(self, *, user_id, title, body, url, kind=None):
            from opencoach.database.models import Notification

            self.session.add(Notification(user_id=user_id, title=title, body=body, url=url, category="training"))
            self.session.commit()
            sent.append((title, body))
            return SimpleNamespace(sent=1)

    monkeypatch.setattr("opencoach.services.push_notification.PushNotificationService", _Push)

    assert service.send_monthly_summary(db, athlete_profile_id=profile_id, user_id=user_id, today=date(2026, 12, 4)) == "not_today"
    assert service.send_monthly_summary(db, athlete_profile_id=profile_id, user_id=user_id, today=date(2026, 12, 1)) == "sent"
    assert service.send_monthly_summary(db, athlete_profile_id=profile_id, user_id=user_id, today=date(2026, 12, 2)) == "already_sent"

    title, body = sent[0]
    assert title == "Bilan de novembre : 31 km"
    assert "31 km et 700 m de D+ en 2 sorties (3 h 10), +55 % de volume par rapport à octobre." in body
    assert "Course : Trail test en 2 h 10." in body
    assert "Autres sports : 45 min." in body
    assert len(sent) == 1
