from datetime import date, datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.coaching.feeling_load import FeelingLoadDay, feeling_load_insight

TODAY = date(2026, 12, 9)


def _days(energy, wellness=None, loads=None):
    n = len(energy)
    wellness = wellness or [5] * n
    loads = loads or [50.0] * n
    return [
        FeelingLoadDay(day=TODAY - timedelta(days=n - 1 - i), load=loads[i], energy=energy[i], wellness=wellness[i])
        for i in range(n)
    ]


def test_energy_drop_with_rising_load():
    energy = [4] * 51 + [3, 2, 3, 2, 3]
    loads = [40.0] * 49 + [80.0] * 7
    insight = feeling_load_insight(_days(energy, loads=loads))
    assert insight is not None and "énergie baisse" in insight and "charge monte (+100 %" in insight


def test_energy_drop_without_load_rise_points_elsewhere():
    insight = feeling_load_insight(_days([4] * 51 + [2, 3, 2, 3, 2]))
    assert insight is not None and "sans hausse de charge" in insight


def test_wellness_drop_with_rising_load():
    wellness = [5] * 51 + [3, 3, 3, 3, 3]
    loads = [40.0] * 49 + [60.0] * 7
    insight = feeling_load_insight(_days([4] * 56, wellness, loads))
    assert insight is not None and "bien-être baisse" in insight


def test_load_rise_with_good_energy_is_praised():
    insight = feeling_load_insight(_days([4] * 56, loads=[40.0] * 49 + [70.0] * 7))
    assert insight is not None and "tu assimiles bien" in insight


def test_nothing_to_say_with_few_answers():
    energy = [None] * 53 + [2, 2, 2]
    assert feeling_load_insight(_days(energy)) is None
    assert feeling_load_insight(_days([4] * 56)) is None


def test_feeling_load_endpoint_returns_daily_series():
    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import Activity, AthleteProfile, User
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.add(Activity(
            athlete_profile_id=profile.id, provider="coros", provider_activity_id="a1", name="Sortie",
            sport_type="Course extérieure", start_at=datetime.combine(date.today(), datetime.min.time()).replace(hour=7),
            distance_m=10000, moving_time_seconds=3600, training_load=72,
        ))
        db.commit()
        profile_id = profile.id

    def _db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    try:
        client = TestClient(app)
        response = client.get("/api/training-stats/feeling-load?days=14")
        assert response.status_code == 200
        payload = response.json()
        assert len(payload["days"]) == 14
        assert payload["days"][-1]["load"] == 72
        assert payload["days"][-1]["energy"] is None
        assert payload["insight"] is None
        assert client.get("/api/training-stats/feeling-load?days=5").status_code == 422
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_calculate_range_matches_day_by_day():
    from opencoach.database.base import Base
    from opencoach.database.models import Activity, AthleteProfile, User
    from opencoach.database.repositories import SqlActivityRepository, SqlTrainingSessionRepository
    from opencoach.training import DailyTrainingLoadService

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        for offset, hour, load in ((0, 7, 50), (0, 18, 30), (2, 23, 80), (5, 0, 40)):
            db.add(Activity(
                athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(uuid4()), name="Sortie",
                sport_type="Course extérieure",
                start_at=datetime.combine(TODAY - timedelta(days=offset), datetime.min.time()).replace(hour=hour),
                distance_m=8000, moving_time_seconds=2400, training_load=load,
            ))
        db.commit()
        service = DailyTrainingLoadService(SqlActivityRepository(db), SqlTrainingSessionRepository(db))
        start = TODAY - timedelta(days=6)
        ranged = service.calculate_range(profile.id, start, TODAY)
        assert [d.total_load for d in ranged] == [
            service.calculate(profile.id, start + timedelta(days=i)).total_load for i in range(7)
        ]
        assert ranged[-1].total_load == 80
    engine.dispose()



def test_baisse_signalee_en_orange_mais_pas_les_felicitations():
    from opencoach.coaching.feeling_load import feeling_load_attention

    assert feeling_load_attention(_days([4] * 51 + [2, 3, 2, 3, 2])) is True
    assert feeling_load_attention(_days([4] * 56, loads=[40.0] * 49 + [70.0] * 7)) is False
