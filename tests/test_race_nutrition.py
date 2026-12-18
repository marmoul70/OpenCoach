from datetime import date

from fastapi.testclient import TestClient

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.planning.race_nutrition import NutritionProductInput, plan_race_nutrition
from opencoach.weather.race_climate import race_climate, race_climate_lines

from test_race_course_api import _setup

GEL = NutritionProductInput("gel", "Maurten 100", 25)
CAFFEINE_GEL = NutritionProductInput("gel", "Maurten Caf 100", 25, caffeine_mg=100)
COMPOTE = NutritionProductInput("compote", "Pom'Potes", 15)
POWDER = NutritionProductInput("drink", "Tailwind", 50, sodium_mg=620, serving_volume_ml=500)


def test_long_trail_counts_gels_compotes_and_powder_every_other_aid_station():
    plan = plan_race_nutrition(
        minutes=480, products=[GEL, CAFFEINE_GEL, COMPOTE, POWDER],
        carbs_per_hour=70, fluids_per_hour_ml=600, sodium_per_hour_mg=500, aid_station_count=6,
    )
    counts = {item.name: item.count for item in plan.quantities}
    assert counts == {"Maurten 100": 8, "Maurten Caf 100": 3, "Pom'Potes": 4, "Tailwind": 4}
    assert plan.lines[0].startswith("À emporter : 8 gels Maurten 100, 3 gels Maurten Caf 100, 4 compotes")
    assert "un ravito sur deux" in plan.lines[1]
    assert 65 <= plan.carbs_per_hour <= 80
    # Sodium sous l'objectif : conseil de sel.
    assert any("pastilles de sel" in line for line in plan.lines)


def test_powder_alone_fills_every_flask_and_short_race_needs_nothing():
    plan = plan_race_nutrition(minutes=180, products=[POWDER], carbs_per_hour=60, fluids_per_hour_ml=500)
    assert plan.quantities[0].count == 3 and "toutes tes flasques" in plan.lines[1]
    assert plan_race_nutrition(minutes=60, products=[GEL]) is None
    assert plan_race_nutrition(minutes=180, products=[]) is None


def test_climate_summary_from_archive():
    def fetch(url, params):
        days, tmax, tmin, rain, wind = [], [], [], [], []
        for year in range(2021, 2026):
            for offset in range(-7, 8):
                day = date(year, 3, 15).toordinal() + offset
                days.append(date.fromordinal(day).isoformat())
                tmax.append(12.0)
                tmin.append(2.0)
                rain.append(3.0 if offset % 2 else 0.0)
                wind.append(20.0)
        return {"daily": {"time": days, "temperature_2m_max": tmax, "temperature_2m_min": tmin,
                          "precipitation_sum": rain, "wind_speed_10m_max": wind}}

    climate = race_climate(latitude=45.9, longitude=3.0, race_date=date(2026, 3, 15), fetch=fetch)
    assert climate["temperature_min_c"] == 2 and climate["temperature_max_c"] == 12
    assert climate["period"] == "mi-mars"
    lines = race_climate_lines(climate)
    assert lines[0] == "Mi-mars, sur les 5 dernières années : 2 à 12 °C en moyenne, pluie 1 jour sur 2, vent jusqu'à 20 km/h."
    assert any("gants" in line for line in lines) and any("imperméable" in line for line in lines)


def test_products_crud_feed_race_plan():
    app, (profile_id, other_id), (race_id, _) = _setup()
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    client = TestClient(app)

    assert client.post("/api/nutrition/products", json={"kind": "pizza", "name": "x", "carbohydrates_g": 10}).status_code == 422
    gel = client.post("/api/nutrition/products", json={"kind": "gel", "name": "Gel 30", "brand": "Marque", "carbohydrates_g": 30}).json()
    assert gel["kind_label"] == "Gel"
    client.post("/api/nutrition/products", json={"kind": "drink", "name": "Poudre", "carbohydrates_g": 40, "sodium_mg": 500, "serving_volume_ml": 500})
    assert len(client.get("/api/nutrition/products").json()) == 2

    plan = client.get(f"/api/races/{race_id}/plan").json()
    food = next(section for section in plan["sections"] if section["title"] == "Alimentation")
    assert food["items"][0].startswith("À emporter :") and "Marque Gel 30" in food["items"][0]

    updated = client.put(f"/api/nutrition/products/{gel['id']}", json={**gel, "carbohydrates_g": 40}).json()
    assert updated["carbohydrates_g"] == 40

    # Produit d'un autre athlète : introuvable.
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: other_id
    assert client.delete(f"/api/nutrition/products/{gel['id']}").status_code == 404
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    assert client.delete(f"/api/nutrition/products/{gel['id']}").status_code == 204


def test_schedule_gives_each_intake_its_minute_for_the_timeline():
    plan = plan_race_nutrition(
        minutes=360, products=[GEL, CAFFEINE_GEL, COMPOTE, POWDER],
        carbs_per_hour=60, fluids_per_hour_ml=750, sodium_per_hour_mg=500,
    )
    gels = [intake for intake in plan.schedule if intake.kind == "gel"]
    counts = {item.name: item.count for item in plan.quantities}
    # Autant de prises que de produits à emporter (hors gel de secours), dans la course.
    assert len(gels) == counts["Maurten 100"] + counts["Maurten Caf 100"]
    assert len([intake for intake in plan.schedule if intake.kind == "compote"]) == counts["Pom'Potes"]
    assert all(30 <= intake.minute <= 350 and intake.minute % 5 == 0 for intake in plan.schedule)
    assert gels[0].minute == 30
    # Caféine en fin de liste, seconde moitié.
    caffeinated = [intake for intake in gels if intake.caffeine]
    assert len(caffeinated) == counts["Maurten Caf 100"] and all(intake.minute >= 180 for intake in caffeinated)
    assert plan.schedule == tuple(sorted(plan.schedule, key=lambda intake: intake.minute))
    assert len(plan.drink_minutes) == counts["Tailwind"] and plan.drink_minutes[0] == 0
    assert (plan.minutes, plan.carbs_target, plan.sodium_target, plan.fluids_per_hour_ml) == (360, 60, 500, 750)
    assert plan.spare_kind == "gel"


def test_compotes_that_do_not_fit_every_two_hours_are_spread_over_the_race():
    plan = plan_race_nutrition(minutes=150, products=[COMPOTE])
    minutes = [intake.minute for intake in plan.schedule]
    assert len(minutes) == plan.quantities[0].count
    assert minutes == sorted(minutes) and minutes[-1] <= 140 and len(set(minutes)) == len(minutes)
