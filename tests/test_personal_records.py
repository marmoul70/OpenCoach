from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity, Notification
from opencoach.database.models.activity_detail import ActivityDetail, ActivityStream
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services.best_efforts import clear_best_efforts_cache
from opencoach.services.notification_preferences import update_preferences
from opencoach.services.personal_records import activity_records, send_record_notifications
from opencoach.training.personal_records import PastRun, find_records, record_line

NOW = datetime(2026, 12, 20, 10, 0, tzinfo=timezone.utc)


def test_un_record_bat_un_temps_existant():
    earlier = [PastRun(2025, 10_000, {"5 km": 1500, "10 km": 3100}), PastRun(2026, 10_000, {"5 km": 1560})]
    records = find_records(year=2026, distance_m=5_000, efforts={"5 km": 1480, "1 km": 270}, earlier=earlier)
    assert [(item.kind, item.label) for item in records] == [("all_time", "5 km")]
    assert record_line(records[0]) == "5 km en 24:40, 20\u00a0s de mieux que ton ancien record."


def test_meilleur_de_l_annee_sans_battre_le_record():
    earlier = [PastRun(2025, 10_000, {"10 km": 2900}), PastRun(2026, 10_000, {"10 km": 3200})]
    [record] = find_records(year=2026, distance_m=10_000, efforts={"10 km": 3050}, earlier=earlier)
    assert record.kind == "year"
    assert record_line(record) == "10 km en 50:50, 2\u00a0min\u00a030 de mieux que ton meilleur de l'année."


def test_premiere_fois_n_est_pas_un_record():
    assert find_records(year=2026, distance_m=21_100, efforts={"Semi": 6000}, earlier=[]) == []


def test_plus_longue_sortie_apres_cinq_sorties():
    earlier = [PastRun(2026, 12_000, {}) for _ in range(5)]
    [record] = find_records(year=2026, distance_m=18_400, efforts={}, earlier=earlier)
    assert record.kind == "longest_year"
    assert record_line(record) == "18,4\u00a0km, ta plus longue sortie de l'année (avant : 12,0\u00a0km)."
    assert find_records(year=2026, distance_m=18_400, efforts={}, earlier=earlier[:4]) == []


@pytest.fixture
def db():
    clear_best_efforts_cache()
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()
    clear_best_efforts_cache()


def _athlete(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    db.add(profile)
    db.commit()
    return user, profile


def _run(db, profile, start, pace_seconds_per_km, km=5, streams=True):
    activity = Activity(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(uuid4()),
        name="Footing", sport_type="Run", start_at=start, distance_m=km * 1000.0,
    )
    db.add(activity)
    db.flush()
    if streams:
        step = 10
        points = int(km * pace_seconds_per_km / step) + 1
        db.add(ActivityDetail(activity_id=activity.id, interval_summary=[]))
        db.add(ActivityStream(activity_id=activity.id, stream_type="time", data=[i * step for i in range(points)]))
        db.add(ActivityStream(activity_id=activity.id, stream_type="distance", data=[i * step * 1000 / pace_seconds_per_km for i in range(points)]))
    db.commit()
    return activity


def test_notification_une_seule_fois(db):
    user, profile = _athlete(db)
    base = NOW.replace(tzinfo=None)
    _run(db, profile, base - timedelta(days=30), 330)
    record = _run(db, profile, base - timedelta(hours=3), 300)
    assert [item["title"] for item in activity_records(db, profile.id, record)] == ["Record personnel sur 5 km", "Record personnel sur 1 km"]

    assert send_record_notifications(db, now=NOW) == 1
    assert send_record_notifications(db, now=NOW) == 0
    [notification] = db.scalars(select(Notification)).all()
    assert notification.user_id == user.id
    assert notification.url == f"/activities/coros/{record.provider_activity_id}"


def test_attend_le_detail_et_respecte_le_reglage(db):
    user, profile = _athlete(db)
    base = NOW.replace(tzinfo=None)
    _run(db, profile, base - timedelta(days=30), 330)
    waiting = _run(db, profile, base - timedelta(hours=3), 300, streams=False)
    assert send_record_notifications(db, now=NOW) == 0
    assert waiting.records_checked_at is None

    update_preferences(db, user.id, {"records": False})
    db.commit()
    _run(db, profile, base - timedelta(hours=1), 290)
    assert send_record_notifications(db, now=NOW) == 0


def test_rien_la_nuit(db):
    _, profile = _athlete(db)
    base = NOW.replace(tzinfo=None)
    _run(db, profile, base - timedelta(days=30), 330)
    _run(db, profile, base - timedelta(hours=3), 300)
    assert send_record_notifications(db, now=NOW.replace(hour=23)) == 0
