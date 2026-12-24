from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.integrations.coros.personal_records import parse_records
from opencoach.services import coros_records as service

TEXT = '"Running personal records\\n1 km: 4:10 (2026-08-11, activity 111)\\n1 mi: 7:22 (2026-11-03, activity 222)\\n5 km: 24:31 (2026-10-16, activity 333)\\nHalf Marathon: 1:52:10 (2026-09-01, activity 444)\\nLongest run: 61.53 km (2026-07-11, activity 555)\\nBiggest climb: 2965 m (2026-07-11, activity 555)"'
RESPONSE = {"content": [{"type": "text", "text": TEXT}]}


def test_lecture_des_records():
    records = parse_records(RESPONSE)
    assert [(r.label, r.value) for r in records] == [
        ("1 km", "4:10"), ("5 km", "24:31"), ("Semi", "1:52:10"),
        ("Plus longue sortie", "61,5 km"), ("Plus gros dénivelé", "2\u202f965 m"),
    ]
    assert records[0].activity_id == "111"


@pytest.fixture
def db():
    service.clear_coros_records_cache()
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()
    service.clear_coros_records_cache()


class FakeClient:
    calls = 0

    def __init__(self, token):
        pass

    def call_tool(self, name, args):
        FakeClient.calls += 1
        assert (name, args) == ("queryPersonalRecords", {"sport": "run"})
        return RESPONSE


def test_records_et_sorties_connues(db, monkeypatch):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    db.add(profile)
    db.add(Activity(id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id="333",
                    name="Course", sport_type="run", start_at=datetime(2026, 10, 16, 8, tzinfo=timezone.utc)))
    db.commit()
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: "jeton")
    data = service.coros_records(db, profile.id, client_factory=FakeClient)
    by_label = {item["label"]: item for item in data["records"]}
    assert by_label["5 km"]["activity_id"] == "333"
    assert by_label["1 km"]["activity_id"] is None
    service.coros_records(db, profile.id, client_factory=FakeClient)
    assert FakeClient.calls == 1


def test_sans_coros(db, monkeypatch):
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: None)
    assert service.coros_records(db, uuid4()) == {"connected": False, "records": []}
