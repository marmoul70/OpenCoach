from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.models.race import Race as RaceModel
from opencoach.database.session import get_db

from test_race_course import _gpx, _wpt


def _setup():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    profiles = []
    races = []
    with Session(engine) as session:
        for _ in range(2):
            user = User(id=uuid4(), email=f"{uuid4()}@example.test")
            session.add(user)
            session.flush()
            profile = AthleteProfile(
                id=uuid4(),
                user_id=user.id,
                vma=15.0,
                heart_rate_zones={"z2": {"max_bpm": 150}, "z3": {"max_bpm": 162}},
            )
            session.add(profile)
            session.flush()
            race = RaceModel(
                athlete_profile_id=profile.id,
                date=date.today() + timedelta(days=60),
                name="Trail test",
                location="Montclair",
                race_type="trail",
                priority="primary",
                distance_km=12,
                elevation_gain_m=200,
                target_time_minutes=90,
                status="planned",
            )
            session.add(race)
            session.flush()
            profiles.append(profile.id)
            races.append(race.id)
        session.commit()

    def database():
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_db] = database
    return app, profiles, races


def test_upload_read_and_delete_course():
    app, (profile_id, _), (race_id, _) = _setup()
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    client = TestClient(app)

    assert client.get(f"/api/races/{race_id}/course").status_code == 404

    response = client.put(
        f"/api/races/{race_id}/course?file_name=trail.gpx",
        content=_gpx(waypoints=_wpt("Ravito", 5) + _wpt("Arrivée", 10)),
        headers={"content-type": "application/gpx+xml"},
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["file_name"] == "trail.gpx"
    assert abs(payload["distance_km"] - 10) < 0.1
    assert payload["time_basis"] == "target"
    assert payload["total_minutes"] == 90
    assert [section["kind"] for section in payload["sections"]] == [
        "flat", "climb", "descent", "flat",
    ]
    assert abs(payload["sections"][-1]["arrival_minutes"] - 90) < 0.5
    assert [item["kind"] for item in payload["waypoints"]] == ["aid", "finish"]
    assert payload["waypoints"][0]["advice"]
    assert len(payload["profile"]) <= 400
    assert len(payload["track"]) <= 700
    assert "162 bpm" in payload["sections"][1]["advice"]

    # Le plan de course reprend la distance et le D+ du GPX.
    plan = client.get(f"/api/races/{race_id}/plan").json()
    assert abs(plan["km_effort"] - 13.0) < 0.3

    assert client.get(f"/api/races/{race_id}/course").status_code == 200
    assert client.delete(f"/api/races/{race_id}/course").status_code == 204
    assert client.get(f"/api/races/{race_id}/course").status_code == 404


def test_course_is_private_to_the_athlete():
    app, (profile_id, other_id), (race_id, _) = _setup()
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    client = TestClient(app)
    client.put(f"/api/races/{race_id}/course", content=_gpx())

    app.dependency_overrides[get_current_athlete_profile_id] = lambda: other_id
    assert client.get(f"/api/races/{race_id}/course").status_code == 404
    assert client.put(f"/api/races/{race_id}/course", content=_gpx()).status_code == 404
    assert client.delete(f"/api/races/{race_id}/course").status_code == 404


def test_invalid_gpx_is_rejected():
    app, (profile_id, _), (race_id, _) = _setup()
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    client = TestClient(app)

    response = client.put(f"/api/races/{race_id}/course", content=b"<html/>")

    assert response.status_code == 422
    assert "GPX" in response.json()["detail"]


def test_course_sent_to_coros(monkeypatch):
    import opencoach.services.coros_routes as coros_routes
    from opencoach.planning.race_course import parse_gpx

    app, (profile_id, other_id), (race_id, _) = _setup()
    current = {"id": profile_id}
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
    client = TestClient(app)
    sent = []
    monkeypatch.setattr(
        coros_routes, "send_route_to_coros",
        lambda db, athlete, *, name, gpx: sent.append((name, parse_gpx(gpx.encode()))),
    )

    assert client.post(f"/api/races/{race_id}/course/coros").status_code == 404
    client.put(f"/api/races/{race_id}/course", content=_gpx(waypoints=_wpt("Ravito", 5)))
    assert client.post(f"/api/races/{race_id}/course/coros").status_code == 204
    name, course = sent[0]
    assert name == "Trail test" and abs(course.distance_km - 10) < 0.2
    assert [waypoint.name for waypoint in course.waypoints] == ["Ravito"]
    current["id"] = other_id
    assert client.post(f"/api/races/{race_id}/course/coros").status_code == 404


def test_gpx_de_la_course_pour_poser_des_reperes():
    from opencoach.planning.race_course import parse_gpx

    app, (profile_id, other_id), (race_id, _) = _setup()
    current = {"id": profile_id}
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
    client = TestClient(app)

    assert client.get(f"/api/races/{race_id}/course/gpx").status_code == 404
    client.put(f"/api/races/{race_id}/course", content=_gpx(waypoints=_wpt("Ravito", 5)))
    response = client.get(f"/api/races/{race_id}/course/gpx")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/gpx+xml")
    course = parse_gpx(response.content)
    assert abs(course.distance_km - 10) < 0.2
    # Les repères déjà là repartent avec la trace : l'éditeur les garde.
    assert [waypoint.name for waypoint in course.waypoints] == ["Ravito"]
    current["id"] = other_id
    assert client.get(f"/api/races/{race_id}/course/gpx").status_code == 404
