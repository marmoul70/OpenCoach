from datetime import date, datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityStream, AthleteProfile, User
from opencoach.database.models.race import Race as RaceModel
from opencoach.database.session import get_db

from test_race_course import _gpx


RACE_DAY = date.today() - timedelta(days=2)


def _setup():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        session.add(user)
        session.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id, vma=15.0)
        session.add(profile)
        session.flush()
        activity = Activity(
            athlete_profile_id=profile.id,
            provider="coros",
            provider_activity_id="race-1",
            name="Trail test",
            sport_type="TrailRun",
            start_at=datetime.combine(RACE_DAY, datetime.min.time()).replace(hour=8),
            distance_m=10000,
            elevation_gain_m=300,
            moving_time_seconds=72 * 60,
            elapsed_time_seconds=76 * 60,
        )
        session.add(activity)
        session.flush()
        distances = [index * 100.0 for index in range(101)]
        times = [index * 43.2 for index in range(101)]
        session.add(ActivityStream(activity_id=activity.id, stream_type="distance", data=distances))
        session.add(ActivityStream(activity_id=activity.id, stream_type="time", data=times))
        common = dict(
            athlete_profile_id=profile.id,
            location="Montclair",
            race_type="trail",
            distance_km=10,
            elevation_gain_m=300,
        )
        done = RaceModel(
            **common,
            date=RACE_DAY,
            name="Trail test",
            priority="training",
            target_time_minutes=70,
            status="completed",
            activity_id=activity.id,
        )
        upcoming = RaceModel(
            **common,
            date=date.today() + timedelta(days=60),
            name="Objectif",
            priority="primary",
            target_time_minutes=80,
            status="planned",
        )
        session.add_all([done, upcoming])
        session.commit()
        ids = (profile.id, done.id, upcoming.id)

    def database():
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_db] = database
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: ids[0]
    return TestClient(app), app, ids


def test_debrief_of_a_completed_race_with_course():
    client, _, (_, race_id, upcoming_id) = _setup()
    assert client.put(f"/api/races/{race_id}/course", content=_gpx()).status_code == 200

    response = client.get(f"/api/races/{race_id}/debrief")

    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["verdict"] == "on_target"
    assert payload["race_minutes"] == 72
    assert payload["stop_minutes"] == 4
    assert [item["kind"] for item in payload["sections"]] == ["flat", "climb", "descent", "flat"]
    assert payload["pacing"]["split_ratio"] == 1.0
    assert payload["recovery"]["easy_days"] == 2
    assert payload["next_race"]["id"] == str(upcoming_id)
    assert payload["next_race"]["estimated_time_min_minutes"] is not None


def test_debrief_requires_a_completed_race_of_the_athlete():
    client, app, (_, _, upcoming_id) = _setup()

    assert client.get(f"/api/races/{upcoming_id}/debrief").status_code == 409

    app.dependency_overrides[get_current_athlete_profile_id] = lambda: uuid4()
    assert client.get(f"/api/races/{upcoming_id}/debrief").status_code == 404


def _payload(client, race_id, **changes) -> dict:
    keys = (
        "date", "name", "location", "race_type", "priority", "distance_km",
        "elevation_gain_m", "target_time_minutes", "status", "activity_id",
    )
    race = client.get(f"/api/races/{race_id}").json()
    return {key: race[key] for key in keys} | changes


def test_debrief_is_kept_until_the_race_changes(monkeypatch):
    from opencoach.api import race_debrief as api

    client, _, (_, race_id, _) = _setup()
    built = []
    original = api._build_debrief
    monkeypatch.setattr(
        api, "_build_debrief", lambda *args: built.append(1) or original(*args)
    )
    url = f"/api/races/{race_id}/debrief"

    first = client.get(url).json()
    assert client.get(url).json() == first
    assert len(built) == 1

    # Parcours ajouté, puis objectif changé : le bilan est refait.
    client.put(f"/api/races/{race_id}/course", content=_gpx())
    assert client.get(url).json()["sections"]
    client.put(f"/api/races/{race_id}", json=_payload(client, race_id, target_time_minutes=90))
    assert client.get(url).json()["verdict"] == "ahead"
    assert len(built) == 3


def test_race_keeps_the_figures_of_its_activity():
    client, _, (_, race_id, _) = _setup()

    saved = client.put(f"/api/races/{race_id}", json=_payload(client, race_id)).json()

    assert saved["actual_distance_km"] == 10
    assert saved["actual_elevation_gain_m"] == 300
    assert saved["actual_time_minutes"] == 72


def test_activity_page_names_its_race():
    client, _, (_, race_id, _) = _setup()
    activity_id = client.get(f"/api/races/{race_id}").json()["activity_id"]

    page = client.get(f"/api/activities/{activity_id}/detail").json()

    assert page["race"] == {
        "id": str(race_id), "name": "Trail test",
        "date": RACE_DAY.isoformat(), "status": "completed",
    }


def test_debrief_of_an_abandoned_race():
    client, _, (_, race_id, _) = _setup()
    client.put(
        f"/api/races/{race_id}",
        json=_payload(client, race_id, status="abandoned", distance_km=20),
    )

    payload = client.get(f"/api/races/{race_id}/debrief").json()

    assert payload["status"] == "abandoned"
    assert payload["headline"] == "Abandon au km 10 après 1 h 12."
    assert payload["verdict"] is None
    assert payload["pacing"] is None
    assert payload["distance_km"] == 10
    assert payload["recovery"]["easy_days"] >= 2
