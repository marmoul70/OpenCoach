from datetime import date, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, User, WellnessDaily
from opencoach.database.models.coros_daily_data import CorosDailyData
from opencoach.services.training_trends import build_training_trends


TODAY = date(2026, 12, 9)  # mercredi
MONDAY = date(2026, 12, 7)


@pytest.fixture
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db
    engine.dispose()


def _profile(db, zones=None):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, heart_rate_zones=zones)
    db.add(profile)
    db.flush()
    return profile.id


def _run(db, profile_id, day, *, provider="coros", km=10.0, minutes=60, hr=150, gain=50, sport="Course extérieure", hour=8):
    db.add(
        Activity(
            athlete_profile_id=profile_id,
            provider=provider,
            provider_activity_id=str(uuid4()),
            name="Sortie",
            sport_type=sport,
            start_at=datetime.combine(day, datetime.min.time()).replace(hour=hour),
            distance_m=km * 1000,
            elevation_gain_m=gain,
            moving_time_seconds=minutes * 60,
            average_heart_rate=hr,
        )
    )


def test_weeks_volume_without_duplicates(session):
    profile_id = _profile(session, {"z2": {"max_bpm": 150}})
    for weeks_ago in range(8):
        day = MONDAY - timedelta(weeks=weeks_ago) + timedelta(days=1)
        _run(session, profile_id, day)
        # Même sortie importée par Intervals : ignorée.
        _run(session, profile_id, day, provider="intervals", sport="Run")
    _run(session, profile_id, MONDAY - timedelta(days=2), sport="Trail", km=20, minutes=150, gain=900)
    _run(session, profile_id, MONDAY - timedelta(days=3), sport="Renforcement musculaire", km=0, minutes=40)
    session.commit()

    trends = build_training_trends(session, athlete_profile_id=profile_id, today=TODAY, weeks=8)

    assert len(trends.weeks) == 8
    assert trends.weeks[-1].week_start == MONDAY
    assert trends.weeks[0].week_start == MONDAY - timedelta(weeks=7)
    last_full = trends.weeks[-2]
    assert last_full.running_km == 30.0
    assert last_full.elevation_gain_m == 950
    assert last_full.sessions == 3
    assert last_full.total_minutes == 250
    assert trends.weeks[-1].running_km == 10.0
    # 10 km en 60 min à 150 bpm, référence 150 bpm : 6:00 /km.
    assert trends.weeks[-1].pace_at_reference_hr == 360
    assert trends.reference_hr == 150


def test_efficiency_progress_in_summary(session):
    profile_id = _profile(session)
    for weeks_ago in range(8):
        day = MONDAY - timedelta(weeks=weeks_ago) + timedelta(days=1)
        # Même allure, FC qui baisse au fil des semaines : plus efficace.
        _run(session, profile_id, day, hr=140 + weeks_ago * 3)
    session.commit()

    trends = build_training_trends(session, athlete_profile_id=profile_id, today=TODAY, weeks=8)

    assert trends.reference_hr == 145
    assert any(item.startswith("Efficacité : à 145 bpm, tu as gagné") for item in trends.summary)
    assert any("10 km par semaine" in item for item in trends.summary)


def test_wellness_uses_one_source_and_skips_stale_provider(session):
    profile_id = _profile(session)
    start = MONDAY - timedelta(weeks=7)
    for offset in range(53):
        day = start + timedelta(days=offset)
        if offset < 21:
            session.add(WellnessDaily(athlete_profile_id=profile_id, provider="intervals", date=day, fitness_ctl=20, fatigue_atl=15, resting_hr=45))
        if offset >= 21:
            session.add(WellnessDaily(athlete_profile_id=profile_id, provider="coros", date=day, fitness_ctl=50 + offset / 10, fatigue_atl=40, resting_hr=52, hrv=44))
        # Intervals figé : la forme décroît mais ne doit pas être mélangée.
        if offset >= 21:
            session.add(WellnessDaily(athlete_profile_id=profile_id, provider="intervals", date=day, fitness_ctl=10, fatigue_atl=1))
    session.add(CorosDailyData(athlete_profile_id=profile_id, metric_date=MONDAY - timedelta(days=30), category="fitness_assessment", payload={"vo2max": 47, "threshold_pace_seconds_per_km": 290}))
    session.add(CorosDailyData(athlete_profile_id=profile_id, metric_date=MONDAY, category="fitness_assessment", payload={"vo2max": 49}))
    session.commit()

    trends = build_training_trends(session, athlete_profile_id=profile_id, today=TODAY, weeks=8)

    ctl = [week.fitness_ctl for week in trends.weeks]
    assert ctl[:3] == [None, None, None]
    assert all(value is not None and value >= 50 for value in ctl[3:])
    assert {week.resting_hr for week in trends.weeks[3:]} == {52}
    assert [point.vo2max for point in trends.fitness] == [47, 49]
    assert any(item.startswith("VO2max COROS : 47 → 49") for item in trends.summary)
    assert any("forme de fond (CTL) progresse" in item and "depuis le" in item for item in trends.summary)


def test_trends_are_private(session):
    mine = _profile(session)
    other = _profile(session)
    _run(session, other, MONDAY)
    session.commit()

    trends = build_training_trends(session, athlete_profile_id=mine, today=TODAY, weeks=8)

    assert all(week.running_km == 0 for week in trends.weeks)
