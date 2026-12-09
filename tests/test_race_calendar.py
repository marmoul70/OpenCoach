"""Agenda des courses : flux iCalendar et lien d'abonnement secret."""

from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, TrainingSession, User
from opencoach.database.models.race import Race
from opencoach.database.session import get_db
from opencoach.planning.race_calendar import CalendarRace, build_race_calendar


def _race(**changes):
    values = dict(
        id="r1", name="Trail des Monts, édition 2027", date=date(2027, 2, 6), location="Oyonnax; Ain",
        priority="primary", status="planned", distance_km=42.5, elevation_gain_m=1300,
        target_time_minutes=360, actual_time_minutes=None,
    )
    values.update(changes)
    return CalendarRace(**values)


def test_calendar_document_format():
    document = build_race_calendar(
        [_race(), _race(id="r0", name="Cross", date=date(2026, 11, 1), status="completed", actual_time_minutes=52, priority="training", elevation_gain_m=None)],
        now=datetime(2026, 12, 9, 10, 0, tzinfo=timezone.utc),
    )
    assert document.startswith("BEGIN:VCALENDAR\r\n") and document.endswith("END:VCALENDAR\r\n")
    assert document.count("BEGIN:VEVENT") == 2
    assert "\n" not in document.replace("\r\n", "")
    assert all(len(line.encode()) <= 75 for line in document.split("\r\n"))
    unfolded = document.replace("\r\n ", "")
    assert "DTSTART;VALUE=DATE:20270206" in unfolded and "DTEND;VALUE=DATE:20270207" in unfolded
    assert "SUMMARY:Trail des Monts\\, édition 2027" in unfolded
    assert "LOCATION:Oyonnax\; Ain" in unfolded
    assert "Objectif principal\\n42\\,5 km · 1300 m D+\\nObjectif : 6 h 00" in unfolded
    assert "SUMMARY:Cross (terminée)" in unfolded and "Terminée en 52 min" in unfolded
    # Rappel uniquement pour la course à venir, la plus ancienne en premier.
    assert unfolded.count("BEGIN:VALARM") == 1
    assert unfolded.index("Cross") < unfolded.index("Trail des Monts")


def test_feed_link_is_secret_public_and_revocable(monkeypatch):
    monkeypatch.setenv("OPENCOACH_SECRET_KEY", Fernet.generate_key().decode())
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        session.add(user)
        session.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        session.add(profile)
        session.flush()
        today = date.today()
        for name, offset, status in (("Prochaine", 30, "planned"), ("Passée", -20, "completed"), ("Ancienne", -500, "completed"), ("Non courue", 10, "not_participated")):
            session.add(Race(
                id=uuid4(), athlete_profile_id=profile.id, date=today + timedelta(days=offset), name=name, location="",
                race_type="trail", priority="primary", distance_km=20, status=status, notes="",
            ))
        session.add(TrainingSession(
            athlete_profile_id=profile.id, date=today + timedelta(days=2), type="easy", title="Footing",
            duration_minutes=45, status="planned",
        ))
        session.commit()
        profile_id = profile.id

    def database():
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_db] = database
    client = TestClient(app)

    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    assert client.get("/api/calendar/races-feed").json() == {"path": None}
    path = client.post("/api/calendar/races-feed").json()["path"]
    assert path.startswith("/api/calendar/feed/") and path.endswith(".ics")
    assert client.get("/api/calendar/races-feed").json() == {"path": path}

    # Le flux se lit sans session (le jeton fait foi) : courses seulement.
    public = TestClient(app)
    response = public.get(path)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/calendar")
    body = response.text
    assert "Prochaine" in body and "Passée" in body
    assert "Ancienne" not in body and "Non courue" not in body and "Footing" not in body

    # Nouveau lien : l'ancien ne marche plus ; suppression : plus rien.
    new_path = client.post("/api/calendar/races-feed").json()["path"]
    assert new_path != path
    assert public.get(path).status_code == 404
    assert public.get(new_path).status_code == 200
    assert client.delete("/api/calendar/races-feed").status_code == 204
    assert public.get(new_path).status_code == 404
    assert public.get("/api/calendar/feed/nimportequoi.ics").status_code == 404



@pytest.mark.real_auth
def test_feed_is_the_only_public_calendar_path(monkeypatch):
    from fastapi import FastAPI
    from sqlalchemy.orm import sessionmaker

    from opencoach.api import auth as auth_api
    from opencoach.api import race_calendar as calendar_api
    from opencoach.authentication.middleware import AuthenticationMiddleware
    from opencoach.database import session as database_session

    from test_auth_securite_comptes import _inscrire

    monkeypatch.setenv("OPENCOACH_AUTH_SESSION_SECRET", "secret-de-test")
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    monkeypatch.setattr(database_session, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "SessionLocal", TestSession)
    monkeypatch.setattr(auth_api, "send_welcome_email_safely", lambda **_: None)
    auth_api._login_states.clear()

    app = FastAPI()
    app.add_middleware(AuthenticationMiddleware)
    app.include_router(auth_api.router)
    app.include_router(calendar_api.router)

    def get_session():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[database_session.get_db] = get_session
    client = TestClient(app)
    _inscrire(client, "Alice", "alice@example.com")
    client.cookies.clear()

    # Gestion du lien : session obligatoire.
    assert client.get("/api/calendar/races-feed").status_code == 401
    assert client.post("/api/calendar/races-feed").status_code == 401
    # Flux : pas de session demandée, un jeton inconnu donne 404.
    assert client.get("/api/calendar/feed/inconnu.ics").status_code == 404


def test_start_time_gives_timed_event_and_eve_reminder():
    from datetime import time

    document = build_race_calendar(
        [_race(start_time=time(7, 30), target_time_minutes=360)],
        now=datetime(2026, 12, 9, 10, 0, tzinfo=timezone.utc),
    ).replace("\r\n ", "")
    assert "BEGIN:VTIMEZONE" in document and "TZID:Europe/Paris" in document
    assert "DTSTART;TZID=Europe/Paris:20270206T073000" in document
    assert "DTEND;TZID=Europe/Paris:20270206T133000" in document
    assert "VALUE=DATE" not in document
    # Veille 18 h → départ 7 h 30 : 13 h 30 avant.
    assert "TRIGGER:-PT13H30M" in document
    assert "départ à 7 h 30" in document
