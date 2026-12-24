from datetime import date, datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity, Watch
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.integrations.coros.devices import parse_devices, same_watch
from opencoach.services import watch_details as service

RESPONSE = {"content": [{"type": "text", "text": '"Devices Used in the Last 7 Days (1)\\n========================\\n\\n1. COROS PACE 4 Pro\\n   Bluetooth ID: AB12\\n   Model Name: COROS PACE 4 Pro\\n   Serial Number: X123\\n   Warranty Expires: 2028-10-01 16:27:44"'}]}


def test_lecture_des_appareils():
    [device] = parse_devices(RESPONSE)
    assert device.name == "COROS PACE 4 Pro"
    assert device.serial == "X123"
    assert device.warranty_until == date(2028, 10, 1)
    assert not hasattr(device, "bluetooth")


def test_meme_montre():
    assert same_watch("PACE 4 Pro", "COROS", "COROS PACE 4 Pro")
    assert same_watch("COROS PACE 4 Pro", None, "COROS PACE 4 Pro")
    assert not same_watch("APEX 2", "COROS", "COROS PACE 4 Pro")
    assert not same_watch("PACE 4 Pro", "COROS", None)


@pytest.fixture
def db():
    service.clear_watch_cache()
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()
    service.clear_watch_cache()


def _setup(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    db.add(profile)
    db.add(Watch(id="w1", athlete_profile_id=profile.id, model="PACE 4 Pro", brand="COROS", active=True))
    for index, device in enumerate(["COROS PACE 4 Pro", None, "Autre montre"]):
        db.add(Activity(
            id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(index),
            name="Course", sport_type="run", start_at=datetime(2026, 11, 1 + index * 3, 8, tzinfo=timezone.utc),
            device_name=device, distance_m=10_000, moving_time_seconds=3600,
        ))
    db.commit()
    return profile


class FakeClient:
    calls = 0

    def __init__(self, token):
        pass

    def call_tool(self, name, args):
        FakeClient.calls += 1
        assert name == "queryDevices"
        return RESPONSE


def test_fiche_montre(db, monkeypatch):
    profile = _setup(db)
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: "jeton")
    details = service.watch_details(db, profile.id, "w1", client_factory=FakeClient)
    assert details["usage"] == {"activities": 2, "distance_km": 20.0, "hours": 2.0, "first_day": "2026-11-01", "last_day": "2026-11-04"}
    assert details["coros"]["warranty_until"] == "2028-10-01"
    assert details["coros"]["serial"] == "X123"
    # Lecture gardée en mémoire : COROS n'est appelé qu'une fois.
    service.watch_details(db, profile.id, "w1", client_factory=FakeClient)
    assert FakeClient.calls == 1


def test_sortie_coros_sans_appareil_et_deux_montres_coros(db, monkeypatch):
    profile = _setup(db)
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: None)
    db.add(Watch(id="w2", athlete_profile_id=profile.id, model="APEX 2", brand="COROS", active=False))
    db.commit()
    # Deux montres COROS : impossible de savoir laquelle a enregistré la sortie sans appareil.
    assert service.watch_details(db, profile.id, "w1")["usage"]["activities"] == 1


def test_sans_coros_et_autre_athlete(db, monkeypatch):
    profile = _setup(db)
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: None)
    details = service.watch_details(db, profile.id, "w1")
    assert details["coros"] is None and details["coros_connected"] is False
    assert service.watch_details(db, uuid4(), "w1") is None
