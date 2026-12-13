"""Boucles proposées : recherche, allure de l'athlète et API."""

import math
from datetime import date, datetime, timedelta
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

import opencoach.services.route_suggestions as service
from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import Activity, AthleteProfile, TrainingSession, User
from opencoach.database.session import get_db
from opencoach.integrations.route_planner import (
    LOCAL_BROUTER_URL,
    PUBLIC_BROUTER_URL,
    LoopRouter,
    RouteServiceError,
    foot_route,
    search_places,
)
from opencoach.planning.race_course import haversine_m
from opencoach.planning.route_suggestion import RoutedTrack, remove_dead_ends, suggest_loops, within_tolerance

START = (45.0, 5.0)


def height(position):
    """Pente régulière vers l'est : 40 m par kilomètre."""
    return 500 + (position[1] - START[1]) * 111_195 * math.cos(math.radians(45)) * 0.04


def heights(positions):
    return [height(position) for position in positions]


def route_with_detours(positions, detour=1.25):
    """Chemins en zigzag : 25 % plus longs que le vol d'oiseau."""
    points = []
    for a, b in zip(positions, positions[1:]):
        length = haversine_m(*a, *b)
        count = max(4, int(length // 100))
        sway = math.sqrt(detour**2 - 1) * length / count
        for index in range(count + 1):
            side = (sway / 2 if index % 2 else -sway / 2) if 0 < index < count else 0
            latitude = a[0] + (b[0] - a[0]) * index / count + side * (b[1] - a[1]) / max(1e-9, math.dist(a, b)) / 111_195
            longitude = a[1] + (b[1] - a[1]) * index / count - side * (b[0] - a[0]) / max(1e-9, math.dist(a, b)) / 78_600
            points.append((latitude, longitude, height((latitude, longitude))))
    return RoutedTrack(points=points, ways={"path": 800.0, "primary": 0.0, "residential": 200.0})


# --- Recherche ---------------------------------------------------------------


def test_boucles_proches_de_la_demande_et_differentes():
    calls = []

    def route(positions):
        calls.append(positions)
        return route_with_detours(positions)

    found = suggest_loops(START, distance_km=15, elevation_gain_m=200, elevations=heights, route=route)
    assert len(found) == 3
    assert len(calls) <= 11
    assert all(call[0] == call[-1] == START for call in calls)
    assert found[0].distance_km == pytest.approx(15, rel=0.06)
    assert found[0].elevation_gain_m == pytest.approx(200, abs=70)
    assert found[0].paved_share == 1.0
    assert all(item.within for item in found)
    # Trois boucles dans la tolérance : inutile d'épuiser les calculs.
    assert len(calls) < 11
    assert len({item.heading for item in found}) == 3


def test_service_arrete_en_route_rend_ce_qui_est_trouve():
    calls = []

    def route(positions):
        calls.append(positions)
        if len(calls) > 2:
            raise RouteServiceError("Trop de calculs.")
        return route_with_detours(positions)

    assert suggest_loops(START, distance_km=10, elevation_gain_m=0, elevations=heights, route=route)
    assert len(calls) == 3

    def down(positions):
        raise RouteServiceError("Trop de calculs.")

    with pytest.raises(RouteServiceError):
        suggest_loops(START, distance_km=10, elevation_gain_m=0, elevations=heights, route=down)


def test_sans_altitude_ni_chemin():
    flat = suggest_loops(
        START, distance_km=10, elevation_gain_m=100, elevations=lambda p: [None] * len(p), route=route_with_detours
    )
    assert flat
    assert suggest_loops(START, distance_km=10, elevation_gain_m=0, elevations=heights, route=lambda p: None) == []


def test_les_impasses_sont_retirees():
    a, b, c, d = [(45.0 + index / 1000, 5.0, None) for index in range(4)]
    side = (45.001, 5.001, None)
    assert remove_dead_ends([a, b, side, b, c, d]) == [a, b, c, d]


def test_tolerance():
    assert within_tolerance(17.0, 400, 20, 400, 0.15)
    assert not within_tolerance(16.9, 400, 20, 400, 0.15)
    assert within_tolerance(20, 480, 20, 400, 0.2)
    assert not within_tolerance(20, 461, 20, 400, 0.15)
    # Parcours plat : 50 m de marge, pas zéro.
    assert within_tolerance(10, 50, 10, 0, 0.1)
    assert not within_tolerance(10, None, 10, 0, 0.1)


def test_route_seulement_ecarte_les_chemins():
    def route(positions):
        found = route_with_detours(positions)
        # Vers l'ouest, la moitié du tracé n'est pas revêtue.
        return RoutedTrack(found.points, found.ways, 500.0 if positions[1][1] < START[1] else 20.0)

    found = suggest_loops(
        START, distance_km=10, elevation_gain_m=100, elevations=heights, route=route, surface="road", max_routes=40
    )
    assert found and all(item.paved_share == 0.98 for item in found)


def test_reglage_route_et_revetement():
    asked = []

    def fetch(url, params):
        asked.append((url, params["profile"]))
        if url == LOCAL_BROUTER_URL:
            raise httpx.ConnectError("arrêté", request=httpx.Request("GET", url))
        feature = {
            "geometry": {"coordinates": [[5.0, 45.0, 1], [5.0, 45.01, 2]]},
            "properties": {
                "messages": [
                    ["Distance", "WayTags"],
                    ["100", "highway=residential"],
                    ["40", "highway=track"],
                    ["30", "highway=track tracktype=grade1"],
                    ["20", "highway=path surface=asphalt"],
                    ["10", "highway=service surface=gravel"],
                ]
            },
        }
        return httpx.Response(200, json={"features": [feature]}, request=httpx.Request("GET", url))

    assert foot_route([START, (45.01, 5.0)], surface="road", fetch=fetch).unpaved_m == 50.0
    assert asked == [(LOCAL_BROUTER_URL, "opencoach-route"), (PUBLIC_BROUTER_URL, "fastbike")]


# --- Services extérieurs ------------------------------------------------------


def test_refus_du_service_et_types_de_voie():
    def refused(url, params):
        return httpx.Response(403, text="", request=httpx.Request("GET", url))

    with pytest.raises(RouteServiceError, match="quelques minutes"):
        foot_route([START, (45.01, 5.0)], fetch=refused)

    def answer(url, params):
        feature = {
            "geometry": {"coordinates": [[5.0, 45.0, 1], [5.0, 45.01, 2]]},
            "properties": {
                "messages": [["Distance", "WayTags"], ["30", "highway=path"], ["20", "surface=x highway=primary_link"]]
            },
        }
        return httpx.Response(200, json={"features": [feature]}, request=httpx.Request("GET", url))

    assert foot_route([START, (45.01, 5.0)], fetch=answer).ways == {"path": 30.0, "primary": 20.0}

    # Sur la VM : beaucoup d'essais, sans attente.
    pauses = []
    router = LoopRouter(START, fetch=answer, pause=pauses.append)
    router([START, (45.01, 5.0)])
    router([START, (45.01, 5.0)])
    assert router.local and pauses == [] and router.max_routes > 11


@pytest.mark.parametrize("failure", ["arrêté", "zone inconnue"])
def test_service_public_en_secours_et_menage(failure):
    asked = []

    def fetch(url, params):
        asked.append(url)
        if url == LOCAL_BROUTER_URL:
            if failure == "arrêté":
                raise httpx.ConnectError("refusé", request=httpx.Request("GET", url))
            return httpx.Response(400, text="datafile E10_N45.rd5 not found", request=httpx.Request("GET", url))
        feature = {"geometry": {"coordinates": [[5.0, 45.0, 1], [5.0, 45.01, 2]]}, "properties": {}}
        return httpx.Response(200, json={"features": [feature]}, request=httpx.Request("GET", url))

    assert foot_route([START, (45.01, 5.0)], fetch=fetch).points
    assert asked == [LOCAL_BROUTER_URL, PUBLIC_BROUTER_URL]

    pauses = []
    router = LoopRouter(START, fetch=fetch, pause=pauses.append)
    router([START, (45.01, 5.0)])
    router([START, (45.01, 5.0)])
    assert not router.local and router.max_routes == 11 and len(pauses) == 1


def test_panne_de_la_vm_ne_deborde_pas_sur_le_service_public():
    asked = []

    def fetch(url, params):
        asked.append(url)
        if len(asked) > 1:
            raise httpx.ConnectError("arrêté", request=httpx.Request("GET", url))
        feature = {"geometry": {"coordinates": [[5.0, 45.0, 1], [5.0, 45.01, 2]]}, "properties": {}}
        return httpx.Response(200, json={"features": [feature]}, request=httpx.Request("GET", url))

    router = LoopRouter(START, fetch=fetch)
    with pytest.raises(RouteServiceError):
        router([START, (45.01, 5.0)])
    assert PUBLIC_BROUTER_URL not in asked


def test_adresse_sans_position_exacte():
    sent = {}

    def answer(url, params):
        sent.update(params)
        feature = {"geometry": {"coordinates": [5.1, 45.1]}, "properties": {"label": "Rue du Lac 00000 Ville"}}
        return httpx.Response(200, json={"features": [feature]}, request=httpx.Request("GET", url))

    assert search_places("rue du lac", near=(45.12345, 5.06789), fetch=answer) == [("Rue du Lac 00000 Ville", 45.1, 5.1)]
    assert (sent["lat"], sent["lon"]) == (45.1, 5.1)


# --- API --------------------------------------------------------------------


class FakeRouter:
    min_routes, max_routes = 0, 11

    def __init__(self, route):
        self._route = route

    def __call__(self, positions):
        return self._route(positions)


@pytest.fixture
def setup(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(id=uuid4(), email="a@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    app = create_app()
    current = {"id": profile.id}
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
    monkeypatch.setattr(service, "elevations", heights)
    monkeypatch.setattr(service, "LoopRouter", lambda start, surface: FakeRouter(route_with_detours))
    # Recherche faite tout de suite, sans fil à part.
    monkeypatch.setattr(service._pool, "submit", lambda run, *args: run(*args))
    service._jobs.clear()
    return TestClient(app), db, profile.id, current


def add_session(db, athlete_id, **values):
    db.add(
        TrainingSession(
            **{
                "id": uuid4(), "athlete_profile_id": athlete_id, "date": date.today() + timedelta(days=2),
                "type": "long_endurance", "sport_type": "TrailRun", "title": "Sortie longue", "description": "",
                "duration_minutes": 120, "intensity": "easy", "status": "planned", **values,
            }
        )
    )
    db.commit()


def test_distance_visee_selon_l_allure_de_l_athlete(setup):
    client, db, athlete_id, _ = setup
    add_session(db, athlete_id, elevation_gain_m=350)
    # Sans sorties : 9 km-effort par heure, soit 18 - 3,5 = 14,5 km.
    target = client.get("/api/routes/session-targets").json()[0]
    assert (target["distance_km"], target["elevation_gain_m"], target["elevation_planned"]) == (14.5, 350, True)

    for index in range(3):
        db.add(
            Activity(
                id=uuid4(), athlete_profile_id=athlete_id, provider="coros", provider_activity_id=str(index), name="Trail",
                sport_type="Trail", start_at=datetime.now() - timedelta(days=index + 3),
                moving_time_seconds=3600, distance_m=9000, elevation_gain_m=200,
            )
        )
    db.commit()
    # 11 km-effort par heure : 22 - 3,5 = 18,5 km.
    assert client.get("/api/routes/session-targets").json()[0]["distance_km"] == 18.5


def test_seances_sans_denivele_ou_hors_sujet(setup):
    client, db, athlete_id, _ = setup
    add_session(db, athlete_id, title="Footing", sport_type="Run", duration_minutes=60)
    add_session(db, athlete_id, title="Renforcement", sport_type="WeightTraining")
    add_session(db, athlete_id, title="Faite", status="completed")
    add_session(db, athlete_id, title="Loin", date=date.today() + timedelta(days=40))
    targets = client.get("/api/routes/session-targets").json()
    assert [item["title"] for item in targets] == ["Footing"]
    assert targets[0]["elevation_planned"] is False
    assert targets[0]["elevation_gain_m"] > 0


def test_recherche_par_l_api_et_enregistrement(setup):
    client, _, _, current = setup
    created = client.post("/api/routes/suggestions", json={"start": START, "distance_km": 15, "elevation_gain_m": 200})
    assert created.status_code == 202
    url = f"/api/routes/suggestions/{created.json()['id']}"
    body = client.get(url).json()
    assert body["done"] and body["percent"] == 100 and body["problem"] is None
    best = body["suggestions"][0]
    assert best["estimated_minutes"] > 60 and best["paved_percent"] == 100
    assert len(best["legs"]) == len(best["anchors"]) - 1 <= 13

    assert body["surface"] == "trail" and best["legs"][0]["mode"] == "trail"
    road = client.post(
        "/api/routes/suggestions", json={"start": START, "distance_km": 15, "elevation_gain_m": 200, "surface": "road"}
    ).json()
    assert road["surface"] == "road" and road["suggestions"][0]["legs"][0]["mode"] == "road"
    assert body["tolerance_percent"] == 15 and best["within_tolerance"] is True

    # Une proposition s'enregistre telle quelle.
    draft = {"name": "Dimanche", "anchors": best["anchors"], "legs": best["legs"]}
    assert client.post("/api/routes", json=draft).json()["distance_km"] == pytest.approx(best["distance_km"], abs=0.05)

    current["id"] = uuid4()
    url = f"/api/routes/suggestions/{road['id']}"
    assert client.get(url).status_code == 404


def test_recherche_refusee_ou_en_panne(setup, monkeypatch):
    client, *_ = setup
    body = {"start": START, "distance_km": 80, "elevation_gain_m": 200}
    assert client.post("/api/routes/suggestions", json=body).status_code == 422

    def down(positions):
        raise RouteServiceError("Le calcul d'itinéraire ne répond pas.")

    assert client.post("/api/routes/suggestions", json={**body, "distance_km": 10, "tolerance_percent": 50}).status_code == 422

    monkeypatch.setattr(service, "LoopRouter", lambda start, surface: FakeRouter(down))
    result = client.post("/api/routes/suggestions", json={**body, "distance_km": 10}).json()
    assert result["done"] and result["suggestions"] == []
    assert result["problem"] == "Le calcul d'itinéraire ne répond pas."
