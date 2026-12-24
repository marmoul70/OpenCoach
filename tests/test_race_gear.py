from datetime import date, time
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.planning.race_gear import RaceGearInput, race_gear_checklist, runs_in_dark


def _categories(items):
    return {item.category: item for item in items}


def test_long_winter_trail_needs_vest_jacket_layers_and_lamp():
    race = RaceGearInput(
        race_date=date(2027, 2, 6), race_type="trail", distance_km=42, elevation_gain_m=1300,
        duration_minutes=390, start_time=time(8, 0),
    )
    items = _categories(race_gear_checklist(race, {"poles": ["Leki"], "trail_shoes": ["Speedgoat"]}))
    assert items["trail_shoes"].level == "essential" and items["trail_shoes"].owned == ("Speedgoat",)
    assert items["hydration_vest"].level == "essential"
    assert items["waterproof_jacket"].level == "essential" and items["waterproof_jacket"].often_mandatory
    assert items["warm_layer"].level == "essential"
    assert "survival_blanket" in items and "whistle" in items and "cup" in items
    # 8 h + 6 h 30 = 14 h 30 : avant le coucher du soleil de février, pas de frontale.
    assert "headlamp" not in items
    # 1 300 m pour 42 km : pas assez raide pour conseiller les bâtons.
    assert "poles" not in items


def test_steep_trail_advises_poles_and_late_finish_needs_lamp():
    race = RaceGearInput(
        race_date=date(2027, 5, 7), race_type="trail", distance_km=46, elevation_gain_m=2600,
        duration_minutes=720, start_time=time(10, 0),
    )
    items = _categories(race_gear_checklist(race))
    assert items["poles"].level == "advised"
    assert items["headlamp"].level == "essential"
    assert runs_in_dark(race)


def test_road_race_with_forecast_heat():
    race = RaceGearInput(
        race_date=date(2027, 6, 20), race_type="road", distance_km=21.1, elevation_gain_m=80,
        duration_minutes=100, start_time=time(9, 0),
        weather={"temperature_min_c": 18, "temperature_max_c": 27, "precipitation_probability": 10},
    )
    items = race_gear_checklist(race)
    by = _categories(items)
    assert "road_shoes" in by and "hydration_vest" not in by and "warm_layer" not in by
    assert by["cap_sunglasses"].level == "advised"
    assert "race_belt" in by
    assert [item.level for item in items] == sorted((item.level for item in items), key=["essential", "advised", "useful"].index)


@pytest.fixture
def client():
    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, Race, Shoe, User
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        db.add(Shoe(id="shoe-1", athlete_profile_id=profile.id, model="Speedgoat 6", brand="Hoka", active=True, category="trail"))
        race = Race(
            athlete_profile_id=profile.id, date=date(2030, 2, 6), name="Trail d'hiver", location="",
            race_type="trail", priority="primary", distance_km=42, elevation_gain_m=1300, status="planned", notes="",
        )
        db.add(race)
        db.commit()
        ids = (profile.id, race.id)

    def _db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: ids[0]
    try:
        yield TestClient(app), ids
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_gear_crud_and_race_checklist(client):
    http, (_, race_id) = client
    created = http.post("/api/equipment/gear", json={"category": "poles", "name": " Distance Carbon ", "brand": "Black Diamond"})
    assert created.status_code == 201
    gear = created.json()
    assert gear["name"] == "Distance Carbon" and gear["category_label"] == "Bâtons"
    assert http.post("/api/equipment/gear", json={"category": "jetpack", "name": "x"}).status_code == 422

    updated = http.put(f"/api/equipment/gear/{gear['id']}", json={"category": "poles", "name": "Distance Carbon Z", "active": True})
    assert updated.json()["name"] == "Distance Carbon Z"
    http.post("/api/equipment/gear", json={"category": "hydration_vest", "name": "ADV Skin 12"})
    assert len(http.get("/api/equipment/gear").json()) == 2

    checklist = http.get(f"/api/races/{race_id}/gear")
    assert checklist.status_code == 200
    items = {item["category"]: item for item in checklist.json()["items"]}
    assert items["trail_shoes"]["owned"] == ["Hoka Speedgoat 6"]
    assert items["hydration_vest"]["owned"] == ["ADV Skin 12"]
    assert items["waterproof_jacket"]["owned"] == []

    assert http.delete(f"/api/equipment/gear/{gear['id']}").status_code == 204
    assert http.delete(f"/api/equipment/gear/{gear['id']}").status_code == 404
    assert len(http.get("/api/equipment/gear/categories").json()) >= 10


def test_tailles_du_materiel(client):
    http = client[0] if isinstance(client, tuple) else client
    item = http.post("/api/equipment/gear", json={"category": "hydration_vest", "name": "Gilet 12 L", "size": " M "}).json()
    assert item["size"] == "M"
    assert http.get("/api/equipment/sizes").json()["shoe"] is None
    saved = http.put("/api/equipment/sizes", json={"shoe": " 44 ", "top": "M", "notes": ""}).json()
    assert saved["shoe"] == "44" and saved["top"] == "M" and saved["notes"] is None
    assert http.get("/api/equipment/sizes").json()["top"] == "M"


def test_race_meals_endpoint(client):
    http, (_, race_id) = client
    menu = http.get(f"/api/races/{race_id}/meals").json()
    assert menu["start_assumed"] and menu["weight_assumed"]
    assert [day["label"] for day in menu["days"]] == ["Avant-veille", "Veille", "Jour de la course"]
    assert menu["days"][-1]["meals"][0]["time"] == "05:00"
