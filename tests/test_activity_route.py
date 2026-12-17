"""Sortie déjà faite : fichier GPX complet et parcours de « Mes parcours »."""

from datetime import datetime
from uuid import uuid4
from xml.etree import ElementTree

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityDetail, ActivityStream, AthleteProfile, User
from opencoach.database.session import get_db
from opencoach.planning.activity_track import build_activity_gpx, build_samples, route_track
from opencoach.planning.race_course import measure_track

GPX = "{http://www.topografix.com/GPX/1/1}"
TPX = "{http://www.garmin.com/xmlschemas/TrackPointExtension/v1}"


def streams(points=400):
    """Environ 3,3 m par seconde vers le nord, en montée ; pas de GPS au départ."""

    return {
        "time": list(range(points)),
        "latitude": [None, 0] + [45 + index * 0.00003 for index in range(2, points)],
        "longitude": [None, 0] + [5.0] * (points - 2),
        "altitude": [None] * 4 + [300 + index * 0.1 for index in range(4, points)],
        "heartrate": [None] * 5 + [150] * (points - 5),
        "cadence": [180.0] * points,
        "watts": [250] * points,
    }


def test_points_sans_trou_ni_position_aberrante():
    data = streams()
    data["latitude"][100] = 46.0
    samples = build_samples(data, on_foot=True)
    assert len(samples) == 397
    assert samples[0].seconds == 2
    assert all(sample.latitude < 45.1 for sample in samples)


def test_vrai_deplacement_garde():
    # GPS coupé dans un tunnel : la trace repart plus loin et n'y revient pas.
    data = streams()
    data["latitude"][200:] = [value + 0.01 for value in data["latitude"][200:]]
    assert len(build_samples(data, on_foot=True)) == 398


def test_pause_sans_kilometres_en_plus():
    data = streams()
    here = data["latitude"][200]
    for index in range(200, 300):
        data["latitude"][index] = here + (index % 2) * 0.00002
    data["latitude"][300:] = [here + (index - 299) * 0.00003 for index in range(300, 400)]
    distance_km, _, _ = measure_track(route_track(build_samples(data, on_foot=True)))
    assert distance_km == pytest.approx(298 * 3.336 / 1000, abs=0.02)


def test_gpx_complet():
    content = build_activity_gpx(
        "Côte & descente",
        build_samples(streams(), on_foot=True),
        start_at=datetime(2026, 12, 8, 8, 47, 1),
        sport_type="Trail",
    )
    root = ElementTree.fromstring(content)
    assert root.find(f"{GPX}trk/{GPX}name").text == "Côte & descente"
    points = list(root.iter(f"{GPX}trkpt"))
    assert points[0].find(f"{GPX}time").text == "2026-12-08T08:47:03Z"
    assert points[0].find(f"{GPX}ele").text == "300.4"
    assert next(points[0].iter(f"{TPX}hr"), None) is None
    assert next(points[10].iter(f"{TPX}hr")).text == "150"
    # À pied, 180 pas par minute s'écrivent 90 tours d'une jambe.
    assert next(points[10].iter(f"{TPX}cad")).text == "90"
    assert "PowerInWatts>250<" in content


@pytest.fixture
def setup():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    profiles = []
    for _ in range(2):
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profiles.append(AthleteProfile(id=uuid4(), user_id=user.id))
        db.add(profiles[-1])
    db.flush()

    def activity(data, distance_m):
        item = Activity(
            id=uuid4(),
            athlete_profile_id=profiles[0].id,
            provider="coros",
            provider_activity_id=str(uuid4()),
            name="Trail du matin",
            sport_type="Trail",
            start_at=datetime(2026, 12, 8, 8, 47, 1),
            start_at_local=datetime(2026, 12, 8, 9, 47, 1),
            distance_m=distance_m,
            elapsed_time_seconds=400,
        )
        db.add(item)
        db.flush()
        db.add(ActivityDetail(activity_id=item.id, interval_summary=[]))
        db.flush()
        for stream_type, values in data.items():
            db.add(ActivityStream(activity_id=item.id, stream_type=stream_type, data=values))
        db.commit()
        return str(item.id)

    app = create_app()
    current = {"id": profiles[0].id}
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
    client = TestClient(app)
    client.use_other_athlete = lambda: current.update(id=profiles[1].id)
    return client, activity


def test_sortie_rangee_une_seule_fois(setup):
    client, activity = setup
    activity_id = activity(streams(), 1330)

    saved = client.post(f"/api/activities/{activity_id}/route").json()
    assert saved["name"] == "Trail du matin – 08/12/2026"
    assert saved["created"] and saved["complete"]
    again = client.post(f"/api/activities/{activity_id}/route").json()
    assert again["id"] == saved["id"] and not again["created"]

    assert [route["id"] for route in client.get("/api/routes").json()] == [saved["id"]]
    route = client.get(f"/api/routes/{saved['id']}").json()
    assert route["distance_km"] == pytest.approx(1.32, abs=0.02)
    assert route["elevation_gain_m"] == pytest.approx(39, abs=3)
    assert len(route["legs"]) == len(route["anchors"]) - 1
    # Modifiable et exportable comme les autres parcours.
    assert client.put(f"/api/routes/{saved['id']}", json=route).status_code == 200
    assert client.get(f"/api/routes/{saved['id']}/gpx").status_code == 200


def test_fichier_et_acces(setup):
    client, activity = setup
    activity_id = activity(streams(), 5000)
    assert client.post(f"/api/activities/{activity_id}/route").json()["complete"] is False
    response = client.get(f"/api/activities/{activity_id}/gpx")
    assert response.headers["content-type"].startswith("application/gpx+xml")
    assert 'filename="trail-du-matin-08-12-2026.gpx"' in response.headers["content-disposition"]

    client.use_other_athlete()
    assert client.get(f"/api/activities/{activity_id}/gpx").status_code == 404
    assert client.post(f"/api/activities/{activity_id}/route").status_code == 404


def test_sortie_sans_gps(setup):
    client, activity = setup
    activity_id = activity({"time": [0, 1], "heartrate": [120, 121]}, 1000)
    assert client.get(f"/api/activities/{activity_id}/gpx").status_code == 422
    response = client.post(f"/api/activities/{activity_id}/route")
    assert response.status_code == 422
    assert response.json()["detail"] == "Cette sortie n'a pas de trace GPS."
