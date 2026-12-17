"""Page Navigation : tronçons, import, enregistrement et export GPX."""

from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

import opencoach.api.planned_routes as api
from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.session import get_db
from opencoach.integrations.route_planner import RouteLegError, elevations, routed_leg, straight_leg
from opencoach.planning.planned_route import build_gpx, import_route, join_legs
from opencoach.planning.race_course import parse_gpx

A, B = (45.0, 5.0), (45.01, 5.0)


def answer(status=200, body=None):
    def fetch(url, params):
        fetch.params = params
        return httpx.Response(status, json=body, request=httpx.Request("GET", url))

    return fetch


def gpx(points=200, name="Tour du lac"):
    # Environ 11 m entre deux points, en montée régulière.
    track = [(45 + index * 0.0001, 5.0, 300.0 + index) for index in range(points)]
    return build_gpx(name, track, [{"name": "Ravito & eau", "latitude": 45.005, "longitude": 5.0}])


# --- Tronçons ------------------------------------------------------------


def test_troncon_par_les_chemins():
    fetch = answer(body={"features": [{"geometry": {"coordinates": [[5.0, 45.0, 300], [5.001, 45.01, 320.4]]}}]})
    assert routed_leg(A, B, fetch=fetch) == [(45.0, 5.0, 300.0), (45.01, 5.001, 320.4)]
    # BRouter attend longitude puis latitude.
    assert fetch.params["lonlats"] == "5.0,45.0|5.0,45.01"


def test_troncon_impossible_explique():
    with pytest.raises(RouteLegError, match="Aucun chemin"):
        routed_leg(A, B, fetch=answer(400, {}))
    with pytest.raises(RouteLegError, match="ne répond pas"):
        routed_leg(A, B, fetch=answer(503, {}))
    with pytest.raises(RouteLegError, match="ne répond pas"):
        routed_leg(A, B, fetch=answer(200, {"features": []}))
    with pytest.raises(RouteLegError, match="trop éloignés"):
        routed_leg(A, (47.0, 5.0), fetch=answer())


def test_altitude_ign_puis_secours_limite():
    """Open-Meteo, au quota partagé avec la météo, ne reçoit que les manques."""
    asked = []

    def ign(url, body):
        count = len(body["lat"].split("|"))
        return httpx.Response(200, json={"elevations": [-99999.0] + [400.0] * (count - 1)}, request=httpx.Request("POST", url))

    def meteo(url, params):
        asked.append(len(params["latitude"].split(",")))
        return httpx.Response(200, json={"elevation": [500.0] * asked[-1]}, request=httpx.Request("GET", url))

    assert elevations([A, B], fetch=meteo, post=ign) == [500.0, 400.0]
    assert asked == [1]
    # Toute une grille hors de France : pas d'envoi en masse.
    assert elevations([A] * 400, fetch=meteo, post=answer(500, {})) == [None] * 400
    assert asked == [1]


def test_ligne_droite_avec_ou_sans_altitude():
    def open_meteo(url, params):
        count = len(params["latitude"].split(","))
        return httpx.Response(200, json={"elevation": [500.0] * count}, request=httpx.Request("GET", url))

    points = straight_leg(A, B, fetch=open_meteo, post=answer(500, {}))
    assert points[0] == (45.0, 5.0, 500.0) and points[-1] == (45.01, 5.0, 500.0)
    assert straight_leg(A, B, fetch=answer(500, {}), post=answer(500, {}))[0] == (45.0, 5.0, None)


# --- GPX -------------------------------------------------------------------


def test_import_puis_export_garde_la_trace():
    imported = import_route(gpx().encode())
    assert imported.name == "Tour du lac"
    assert len(imported.legs) == len(imported.anchors) - 1 >= 2
    track = join_legs(imported.legs)
    assert len(track) == 200
    again = parse_gpx(build_gpx("A & <B>", track, []).encode())
    assert again.name == "A & <B>"
    assert again.distance_km == parse_gpx(gpx().encode()).distance_km
    assert [item.name for item in imported.waypoints] == ["Ravito & eau"]


# --- API -------------------------------------------------------------------


@pytest.fixture
def client():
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
    db.commit()
    app = create_app()
    current = {"id": profiles[0].id}
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
    test_client = TestClient(app)
    test_client.use_other_athlete = lambda: current.update(id=profiles[1].id)
    return test_client


def test_cycle_complet_et_parcours_prive(client):
    draft = client.post("/api/routes/import", content=gpx().encode()).json()
    assert draft["legs"][0]["mode"] == "import"

    created = client.post("/api/routes", json=draft)
    assert created.status_code == 201
    route = created.json()
    assert route["distance_km"] == pytest.approx(2.21, abs=0.02)
    assert route["elevation_gain_m"] == pytest.approx(197, abs=5)

    listed = client.get("/api/routes").json()
    assert [item["name"] for item in listed] == ["Tour du lac"]
    assert "legs" not in listed[0] and len(listed[0]["preview"]) <= 120

    url = f"/api/routes/{route['id']}"
    assert client.put(url, json={**draft, "name": " Boucle d'été "}).json()["name"] == "Boucle d'été"
    exported = client.get(f"{url}/gpx")
    assert 'filename="boucle-d-ete.gpx"' in exported.headers["content-disposition"]
    assert parse_gpx(exported.content).distance_km == route["distance_km"]

    client.use_other_athlete()
    assert client.get("/api/routes").json() == []
    for call in (client.get(url), client.get(f"{url}/gpx"), client.put(url, json=draft), client.delete(url)):
        assert call.status_code == 404


def test_suppression_et_refus(client):
    draft = client.post("/api/routes/import", content=gpx().encode()).json()
    route = client.post("/api/routes", json=draft).json()
    assert client.delete(f"/api/routes/{route['id']}").status_code == 204
    assert client.get("/api/routes").json() == []

    assert client.post("/api/routes/import", content=b"rien").status_code == 422
    assert client.post("/api/routes", json={**draft, "name": "  "}).status_code == 422
    assert client.post("/api/routes", json={**draft, "legs": draft["legs"][:-1]}).status_code == 422


def test_troncon_par_l_api(client, monkeypatch):
    monkeypatch.setattr(api, "routed_leg", lambda start, end, surface: [(*start, 1.0), (*end, 2.0)])
    body = client.get("/api/routes/leg", params={"start": "45,5", "end": "45.01,5"}).json()
    assert body == {"points": [[45.0, 5.0, 1.0], [45.01, 5.0, 2.0]], "problem": None}

    def missing(start, end, surface):
        raise RouteLegError("Aucun chemin trouvé entre ces deux points.")

    monkeypatch.setattr(api, "routed_leg", missing)
    body = client.get("/api/routes/leg", params={"start": "45,5", "end": "45.01,5"}).json()
    assert body == {"points": [], "problem": "Aucun chemin trouvé entre ces deux points."}
    assert client.get("/api/routes/leg", params={"start": "x", "end": "95,5"}).status_code == 422


def test_envoi_du_parcours_vers_coros(client, monkeypatch):
    import opencoach.services.coros_routes as coros_routes
    from opencoach.services.coros_routes import CorosRouteError

    sent = []

    def fake_send(db, athlete_profile_id, *, name, gpx):
        sent.append((name, parse_gpx(gpx.encode()).distance_km))

    monkeypatch.setattr(coros_routes, "send_route_to_coros", fake_send)
    draft = client.post("/api/routes/import", content=gpx().encode()).json()
    route = client.post("/api/routes", json=draft).json()
    assert client.post(f"/api/routes/{route['id']}/coros").status_code == 204
    assert sent == [("Tour du lac", route["distance_km"])]

    def refused(db, athlete_profile_id, *, name, gpx):
        raise CorosRouteError("Ce parcours est déjà dans COROS.")

    monkeypatch.setattr(coros_routes, "send_route_to_coros", refused)
    answer = client.post(f"/api/routes/{route['id']}/coros")
    assert answer.status_code == 409 and answer.json()["detail"] == "Ce parcours est déjà dans COROS."
    client.use_other_athlete()
    assert client.post(f"/api/routes/{route['id']}/coros").status_code == 404
