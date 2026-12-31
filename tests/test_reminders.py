"""Rappels datés : création, envoi une seule fois au moment choisi, API."""

from datetime import date, datetime, time, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Notification, Race, Reminder
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services.notification_preferences import update_preferences
from opencoach.services.reminders import (
    ReminderDraft,
    ReminderError,
    create_reminder,
    list_reminders,
    send_due_reminders,
    update_reminder,
)

# 20 décembre, 10 h à Paris = 9 h UTC.
NOW = datetime(2026, 12, 20, 9, 0, tzinfo=timezone.utc)


def _utc(day: date, hour: int, minute: int = 0) -> datetime:
    """Heure de Paris en hiver → UTC."""

    return datetime(day.year, day.month, day.day, hour - 1, minute, tzinfo=timezone.utc)


@pytest.fixture
def engine():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def db(engine):
    with Session(engine) as session:
        yield session


def _athlete(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    db.add(profile)
    db.commit()
    return user, profile


def _race(db, profile, name="Trail des crêtes"):
    race = Race(athlete_profile_id=profile.id, date=date(2027, 6, 5), name=name, location="Quelque part",
                race_type="trail", priority="primary", distance_km=40, status="planned")
    db.add(race)
    db.commit()
    return race


def test_envoye_une_seule_fois_au_moment_choisi(db):
    user, profile = _athlete(db)
    race = _race(db, profile)
    opening = date(2027, 2, 7)
    create_reminder(db, profile.id, ReminderDraft("Inscriptions ouvertes", opening, time(9, 0), race_id=race.id), now=NOW)

    assert send_due_reminders(db, now=_utc(opening, 8, 59)) == 0
    assert send_due_reminders(db, now=_utc(opening, 9, 10)) == 1
    assert send_due_reminders(db, now=_utc(opening, 9, 25)) == 0

    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == user.id
    assert notification.title == "Rappel : Inscriptions ouvertes"
    assert notification.body == "Pour « Trail des crêtes »."
    assert notification.url == f"/races/{race.id}"
    assert db.scalars(select(Reminder)).one().sent_at is not None


def test_rappel_en_retard_envoye_quand_meme_avec_sa_note(db):
    user, profile = _athlete(db)
    create_reminder(db, profile.id, ReminderDraft("Commander des gels", date(2026, 12, 21), time(18, 30), note="Boîte de 24"), now=NOW)
    # Serveur arrêté la veille au soir : le rappel part au redémarrage.
    assert send_due_reminders(db, now=_utc(date(2026, 12, 22), 7)) == 1
    notification = db.scalars(select(Notification)).one()
    assert notification.body == "Boîte de 24" and notification.url == "/reminders"


def test_rien_sur_les_appareils_si_coupe(db):
    user, profile = _athlete(db)
    update_preferences(db, user.id, {"reminders": False})
    db.commit()
    create_reminder(db, profile.id, ReminderDraft("Test", date(2026, 12, 21)), now=NOW)
    assert send_due_reminders(db, now=_utc(date(2026, 12, 21), 10)) == 1
    assert db.scalars(select(Notification)).all() == []
    # Compté comme parti : il ne revient pas.
    assert send_due_reminders(db, now=_utc(date(2026, 12, 21), 11)) == 0


def test_moment_passe_refuse_et_modification(db):
    _user, profile = _athlete(db)
    with pytest.raises(ReminderError, match="à venir"):
        create_reminder(db, profile.id, ReminderDraft("Trop tard", date(2026, 12, 20), time(9, 30)), now=NOW)
    with pytest.raises(ReminderError, match="titre"):
        create_reminder(db, profile.id, ReminderDraft("   ", date(2026, 12, 30)), now=NOW)
    other_user, other = _athlete(db)
    with pytest.raises(ReminderError, match="Course"):
        create_reminder(db, profile.id, ReminderDraft("Course d'un autre", date(2026, 12, 30), race_id=_race(db, other).id), now=NOW)

    reminder = create_reminder(db, profile.id, ReminderDraft("Kiné", date(2026, 12, 21), time(8, 0)), now=NOW)
    send_due_reminders(db, now=_utc(date(2026, 12, 21), 8, 5))
    assert reminder.sent_at is not None
    # Seul le texte change : le rappel parti le reste.
    update_reminder(db, profile.id, reminder.id, ReminderDraft("Kiné (genou)", date(2026, 12, 21), time(8, 0)), now=_utc(date(2026, 12, 22), 9))
    assert reminder.sent_at is not None and reminder.title == "Kiné (genou)"
    # Reporté : il repartira au nouveau moment.
    update_reminder(db, profile.id, reminder.id, ReminderDraft("Kiné (genou)", date(2026, 12, 28), time(8, 0)), now=_utc(date(2026, 12, 22), 9))
    assert reminder.sent_at is None
    assert list_reminders(db, other.id) == []


def test_api(engine):
    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
    from opencoach.database.session import get_db

    with Session(engine) as session:
        user, profile = _athlete(session)
        race = _race(session, profile)
        app = create_app()
        app.dependency_overrides[get_db] = lambda: session
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
        app.dependency_overrides[get_current_user_id] = lambda: user.id
        client = TestClient(app)

        created = client.post("/api/reminders", json={"title": "Inscriptions", "remind_on": "2099-02-07", "race_id": str(race.id)})
        assert created.status_code == 201
        body = created.json()
        assert body["remind_at"] == "09:00" and body["race_name"] == "Trail des crêtes" and body["sent"] is False
        assert client.post("/api/reminders", json={"title": "Hier", "remind_on": "2000-01-01"}).status_code == 422

        changed = client.put(f"/api/reminders/{body['id']}", json={"title": "Inscriptions", "remind_on": "2099-02-07", "remind_at": "12:30"})
        assert changed.status_code == 200 and changed.json()["remind_at"] == "12:30" and changed.json()["race_id"] is None
        assert [item["title"] for item in client.get("/api/reminders").json()] == ["Inscriptions"]
        assert client.delete(f"/api/reminders/{body['id']}").status_code == 204
        assert client.get("/api/reminders").json() == []
        assert client.delete(f"/api/reminders/{body['id']}").status_code == 404


def test_pastille_jusqu_a_l_ouverture_de_la_page(engine):
    """Un rappel parti met une pastille sur « Rappels » ; ouvrir la page le marque vu, notification comprise."""

    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
    from opencoach.database.session import get_db

    with Session(engine) as session:
        user, profile = _athlete(session)
        create_reminder(session, profile.id, ReminderDraft(title="Inscriptions", remind_on=date(2026, 12, 21)), now=NOW)
        create_reminder(session, profile.id, ReminderDraft(title="Plus tard", remind_on=date(2027, 3, 1)), now=NOW)
        app = create_app()
        app.dependency_overrides[get_db] = lambda: session
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
        app.dependency_overrides[get_current_user_id] = lambda: user.id
        client = TestClient(app)

        assert client.get("/api/reminders/unread").json() == {"count": 0}
        assert send_due_reminders(session, now=_utc(date(2026, 12, 21), 10)) == 1
        assert client.get("/api/reminders/unread").json() == {"count": 1}
        notification = session.scalars(select(Notification).where(Notification.user_id == user.id)).one()
        assert notification.read_at is None

        items = client.get("/api/reminders").json()
        assert [(item["title"], item["unread"]) for item in items] == [("Plus tard", False), ("Inscriptions", True)]
        assert client.get("/api/reminders/unread").json() == {"count": 0}
        session.refresh(notification)
        assert notification.read_at is not None
        assert [item["unread"] for item in client.get("/api/reminders").json()] == [False, False]

        # Déplacé à un nouveau moment, il repartira et remettra la pastille.
        sent = session.scalars(select(Reminder).where(Reminder.title == "Inscriptions")).one()
        update_reminder(session, profile.id, sent.id, ReminderDraft(title="Inscriptions", remind_on=date(2027, 1, 5)), now=NOW)
        assert sent.seen_at is None and sent.sent_at is None
