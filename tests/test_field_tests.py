from datetime import date
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.coaching.field_tests import FIELD_TESTS, build_description, build_prescription, read_result
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity, PhysiologicalMeasurement
from opencoach.database.models import TrainingSession as SessionModel
from opencoach.database.models.activity_detail import ActivityDetail, ActivityStream
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.integrations.coros.workout_mapper import map_training_session_to_coros
from opencoach.models import TrainingSession
from opencoach.services.field_tests import FieldTestError, apply_field_test, field_test_status, schedule_field_test


def _run(speed_by_second):
    times, distances, total = [], [], 0.0
    for second, speed in enumerate(speed_by_second):
        times.append(float(second))
        distances.append(total)
        total += speed
    return times, distances


def test_demi_cooper_donne_la_vitesse_des_6_meilleures_minutes():
    # 20 min à 10 km/h, 6 min à 16 km/h, 10 min à 9 km/h.
    times, distances = _run([10 / 3.6] * 1200 + [16 / 3.6] * 360 + [9 / 3.6] * 600)
    result = read_result("half_cooper", times=times, distances=distances, heart_rates=None)
    assert result.vma_kmh == 16.0
    assert result.distance_m == 1600


def test_seuil_lit_les_20_dernieres_minutes():
    times, distances = _run([10 / 3.6] * 1200 + [12 / 3.6] * 600 + [13 / 3.6] * 1200 + [9 / 3.6] * 600)
    hearts = [140.0] * 1800 + [168.0] * 1200 + [130.0] * 600
    result = read_result("threshold_30_min", times=times, distances=distances, heart_rates=hearts)
    assert result.threshold_pace_seconds_per_km == round(3600 / 13)
    assert result.threshold_heart_rate == 168


def test_resultat_aberrant_ecarte():
    times, distances = _run([40 / 3.6] * 400)
    assert read_result("half_cooper", times=times, distances=distances, heart_rates=None) is None


@pytest.mark.parametrize("test", FIELD_TESTS, ids=lambda item: item.key)
def test_envoyable_a_coros_sans_cible(test):
    session = TrainingSession(
        id=uuid4(), date=date(2027, 1, 5), type="physiological_test", sport_type="Run", title=test.title,
        description=build_description(test), duration_minutes=test.total_minutes, status="planned",
        prescription=build_prescription(test), intensity="hard",
    )
    payload = map_training_session_to_coros(session)
    assert payload.course["courseName"] == test.title


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _profile(db, **values):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, **values)
    db.add(profile)
    db.commit()
    return profile


def test_programmer_puis_appliquer_apres_validation(db):
    profile = _profile(db, first_name="Camille", vma=15.0)
    session_id = schedule_field_test(db, profile.id, key="half_cooper", day=date(2027, 1, 5))
    assert field_test_status(db, profile.id, session_id)["status"] == "waiting_activity"
    with pytest.raises(FieldTestError):
        apply_field_test(db, profile.id, session_id)

    activity = Activity(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id="t1",
        name="Test", sport_type="Run", start_at=__import__("datetime").datetime(2027, 1, 5, 9), distance_m=5000.0,
    )
    db.add(activity)
    db.flush()
    times, distances = _run([10 / 3.6] * 1200 + [16 / 3.6] * 360 + [9 / 3.6] * 600)
    db.add(ActivityDetail(activity_id=activity.id, interval_summary=[]))
    db.add(ActivityStream(activity_id=activity.id, stream_type="time", data=times))
    db.add(ActivityStream(activity_id=activity.id, stream_type="distance", data=distances))
    db.get(SessionModel, session_id).activity_id = activity.id
    db.commit()

    status = field_test_status(db, profile.id, session_id)
    assert status["result"]["vma_kmh"] == 16.0
    assert db.get(AthleteProfile, profile.id).vma == 15.0  # Rien sans validation.

    applied = apply_field_test(db, profile.id, session_id)
    assert applied["applied"] is True
    assert db.get(AthleteProfile, profile.id).vma == 16.0
    [measure] = db.scalars(select(PhysiologicalMeasurement)).all()
    assert (measure.metric, measure.value, measure.source) == ("vma", 16.0, "field_test")
    with pytest.raises(FieldTestError):
        apply_field_test(db, profile.id, session_id)


def test_seance_d_un_autre_athlete(db):
    owner = _profile(db, first_name="A")
    other = _profile(db, first_name="B")
    session_id = schedule_field_test(db, owner.id, key="half_cooper", day=date(2027, 1, 5))
    with pytest.raises(FieldTestError):
        field_test_status(db, other.id, session_id)
