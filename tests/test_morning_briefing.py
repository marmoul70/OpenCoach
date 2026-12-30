from datetime import date, datetime
from types import SimpleNamespace
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.coaching.morning_briefing import build_morning_briefing, weather_line
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, Notification, User
from opencoach.services import morning_briefing as service
from opencoach.weather.models import HourlyWeather


TODAY = date(2026, 12, 9)


def _hour(hour, temperature=6.0, rain=10, wind=10.0):
    return HourlyWeather(
        time=datetime(2026, 12, 9, hour),
        temperature=temperature,
        precipitation_probability=rain,
        precipitation=0.0,
        weather_code=3,
        wind_speed=wind,
    )


def test_weather_line_points_to_dry_period():
    hours = tuple(_hour(h, temperature=2 + h / 4, rain=80 if 14 <= h < 18 else 10) for h in range(24))

    line = weather_line(hours, current_hour=8)

    assert line == "Météo : 4 à 7 °C, pluie probable l'après-midi : vise le matin."


def test_weather_line_cold_windy_and_dry():
    hours = tuple(_hour(h, temperature=-1, wind=40) for h in range(8, 20))

    assert weather_line(hours, current_hour=8) == "Météo : -1 °C, temps sec, vent soutenu, risque de verglas."
    assert weather_line((), current_hour=8) is None


def test_briefing_content():
    briefing = build_morning_briefing(
        score=92.6,
        briefing_lines=("Nuit correcte.", "Footing 45 min en Z2 : maintenu.", "A.", "B.", "Ligne en trop."),
        weather_hours=(_hour(9),),
        checkin_hint=True,
    )

    assert briefing.title == "Ce matin · forme 93\u00a0%"
    assert briefing.body.startswith("Nuit correcte. Footing 45 min en Z2 : maintenu. A. B. Météo : 6 °C, temps sec.")
    assert "Ligne en trop" not in briefing.body
    assert briefing.body.endswith("tu pourras inverser ou annuler la séance.")
    assert briefing.url == "/feeling"

    fallback = build_morning_briefing(score=None, briefing_lines=(), night_missing=True, return_headline="Reprise après blessure : palier 1 sur 3.")
    assert fallback.title == "Ce matin · ton programme"
    assert fallback.body.startswith("Reprise après blessure : palier 1 sur 3. Les mesures de ta nuit")
    assert fallback.url == "/"


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_send_once_and_wait_for_night(db, monkeypatch):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()

    response = SimpleNamespace(
        readiness=SimpleNamespace(score=81.0, data_age_days=0, signals=[]),
        briefing=["Nuit correcte.", "Sortie longue 1 h 40 : maintenue."],
        session_decisions=[],
    )
    monkeypatch.setattr(service, "_today_response", lambda db, athlete_profile_id: response)
    sent = []

    class _Push:
        def __init__(self, session):
            self.session = session

        def send_training_reminder(self, *, user_id, title, body, url, kind=None):
            sent.append((title, body, url))
            self.session.add(Notification(user_id=user_id, title=title, body=body, category="training", severity="info", url=url))
            self.session.commit()
            return SimpleNamespace(sent=1, failed=0)

    monkeypatch.setattr("opencoach.services.push_notification.PushNotificationService", _Push)
    kwargs = dict(athlete_profile_id=profile.id, user_id=user.id, today=TODAY, now=datetime(2026, 12, 9, 8, 0))

    assert service.send_morning_briefing(db, night_data_available=False, final_attempt=False, **kwargs) == "waiting"
    assert service.send_morning_briefing(db, night_data_available=True, final_attempt=False, **kwargs) == "sent"
    assert service.send_morning_briefing(db, night_data_available=True, final_attempt=True, **kwargs) == "already_sent"
    assert sent == [(
        "Ce matin · forme 81\u00a0%",
        "Nuit correcte. Sortie longue 1 h 40 : maintenue. Pas de séance prévue aujourd'hui : profite du repos.",
        "/",
    )]


def test_stop_in_progress_is_not_repeated(db, monkeypatch):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    response = SimpleNamespace(
        readiness=SimpleNamespace(score=60.0, data_age_days=0, signals=[]),
        briefing=["Nuit correcte.", "Ressenti : maladie déclarée, le repos passe avant tout."],
        session_decisions=[],
    )
    monkeypatch.setattr(service, "_today_response", lambda db, athlete_profile_id: response)
    monkeypatch.setattr(service, "_return_status", lambda db, athlete_profile_id, today: ("Arrêt pour maladie depuis 2 jours.", "stopped"))
    sent = []

    class _Push:
        def __init__(self, session):
            pass

        def send_training_reminder(self, *, user_id, title, body, url, kind=None):
            sent.append(body)
            return SimpleNamespace(sent=1, failed=0)

    monkeypatch.setattr("opencoach.services.push_notification.PushNotificationService", _Push)

    service.send_morning_briefing(
        db, athlete_profile_id=profile.id, user_id=user.id, today=TODAY,
        now=datetime(2026, 12, 9, 8, 0), night_data_available=True, final_attempt=False,
    )

    assert sent == ["Arrêt pour maladie depuis 2 jours. Nuit correcte."]


def test_jour_de_repos_dit_une_seule_fois():
    from opencoach.coaching.morning_briefing import build_morning_briefing

    briefing = build_morning_briefing(
        score=70,
        briefing_lines=("Pas de séance prévue aujourd'hui : profite du repos, une marche ou de la mobilité suffisent.",),
        rest_day=True,
    )
    assert briefing.body.count("Pas de séance prévue") == 1
    alone = build_morning_briefing(score=70, briefing_lines=(), rest_day=True)
    assert "Pas de séance prévue" in alone.body


def test_jour_de_fete_propose_seulement_une_sortie_facile():
    from opencoach.coaching.morning_briefing import build_morning_briefing

    briefing = build_morning_briefing(score=70, briefing_lines=("Pas de séance prévue aujourd'hui.",), rest_day=True, holiday="Noël")
    assert "Noël : pas de séance aujourd'hui ; si tu en as envie, 40 à 50 min en endurance facile" in briefing.body
    assert "Pas de séance prévue" not in briefing.body
