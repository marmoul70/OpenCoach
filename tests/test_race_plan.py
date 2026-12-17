from datetime import date

from opencoach.planning.race_nutrition import NutritionProductInput
from opencoach.planning.race_plan import (
    RacePlanInput,
    TrailReference,
    build_race_plan,
)


TODAY = date(2026, 12, 6)


def race(**overrides) -> RacePlanInput:
    values = dict(
        name="La trace des maquisards",
        date=date(2027, 2, 6),
        priority="training",
        distance_km=42,
        elevation_gain_m=1300,
        target_time_minutes=360,
        vma_kmh=15,
        experience="intermediate",
        zone_two_max_bpm=149,
        zone_three_max_bpm=157,
        zone_four_max_bpm=168,
        trail_shoe="Asics Trabuco 14",
    )
    values.update(overrides)
    return RacePlanInput(**values)


def sections(plan):
    return {section.title.split(" (")[0]: section.items for section in plan.sections}


def test_km_effort_and_vma_estimate() -> None:
    plan = build_race_plan(race(), today=TODAY)

    assert plan.km_effort == 55
    assert plan.days_until == 62
    assert (plan.estimated_time_min_minutes, plan.estimated_time_max_minutes) == (400, 460)
    assert plan.verdict == "ambitious"


def test_recent_trail_runs_refine_the_estimate() -> None:
    plan = build_race_plan(
        race(trail_reference=TrailReference(km_effort=20.65, moving_minutes=106)),
        today=TODAY,
    )

    assert (plan.estimated_time_min_minutes, plan.estimated_time_max_minutes) == (355, 400)
    assert plan.verdict == "realistic"
    assert "sorties trail récentes" in plan.summary


def test_training_race_aims_for_controlled_finish_and_eats_for_it() -> None:
    plan = build_race_plan(race(), today=TODAY)
    content = sections(plan)

    assert plan.recommended_time_minutes == 460
    assert "Vise environ 7 h 40" in content["Stratégie"][0]
    assert "Sur environ 7 h 40" in content["Alimentation"][0]
    assert "finir en contrôle" in plan.summary


def test_primary_race_keeps_target_and_higher_climb_cap() -> None:
    plan = build_race_plan(race(priority="primary"), today=TODAY)
    content = sections(plan)

    assert plan.recommended_time_minutes == 360
    assert any("168 bpm" in item for item in content["Intensité"])
    assert "Sur environ 6 h" in content["Alimentation"][0]
    assert "progression" in plan.summary


def test_equipment_mentions_shoe_and_poles_for_big_climbs() -> None:
    content = sections(build_race_plan(race(), today=TODAY))

    assert content["Matériel"][0].startswith("Asics Trabuco 14")
    assert any("Bâtons" in item for item in content["Matériel"])
    assert "À tester d'ici là" in content


def test_plan_without_physiology_still_gives_guidance() -> None:
    plan = build_race_plan(
        race(vma_kmh=None, zone_two_max_bpm=None, target_time_minutes=None),
        today=TODAY,
    )
    content = sections(plan)

    assert plan.estimated_time_min_minutes is None
    assert plan.verdict is None
    assert "Intensité" not in content
    assert "Stratégie" in content
    assert "Matériel" in content


def test_short_trail_estimate_uses_a_higher_share_of_vma():
    from datetime import date

    from opencoach.planning.race_plan import RacePlanInput, build_race_plan

    def estimate(distance_km, elevation_gain_m):
        plan = build_race_plan(
            RacePlanInput(
                name="Trail",
                date=date(2027, 5, 1),
                priority="training",
                distance_km=distance_km,
                elevation_gain_m=elevation_gain_m,
                target_time_minutes=None,
                vma_kmh=15.0,
            ),
            today=date(2027, 1, 1),
        )
        return plan.estimated_time_min_minutes, plan.estimated_time_max_minutes

    short = estimate(10, 180)
    long = estimate(46, 1560)
    # 11,8 km-effort à 65-74 % de VMA : environ 1 h à 1 h 15.
    assert 60 <= short[0] <= 70
    assert 70 <= short[1] <= 80
    # Format long inchangé : 61,6 km-effort à 48-55 % de VMA.
    assert long == (450, 515)


def test_tiles_get_first_hour_cap_and_fuel_in_short() -> None:
    plan = build_race_plan(race(), today=TODAY)
    assert plan.first_hour_max_bpm == 149
    assert (plan.fuel.carbs_min_per_hour, plan.fuel.carbs_max_per_hour) == (60, 75)
    assert plan.fuel.quantities == ()

    gel = NutritionProductInput("gel", "Gel test", 25)
    counted = build_race_plan(race(nutrition_products=(gel,), carbohydrates_per_hour=60), today=TODAY)
    assert counted.fuel.carbs_min_per_hour == counted.fuel.carbs_max_per_hour
    assert [(item.kind, item.name) for item in counted.fuel.quantities] == [("gel", "Gel test")]

    # Moins de 1 h 15 : rien à emporter.
    short = build_race_plan(race(distance_km=8, elevation_gain_m=0, target_time_minutes=45), today=TODAY)
    assert short.fuel is None
