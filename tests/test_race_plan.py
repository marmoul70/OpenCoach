from datetime import date

from opencoach.planning.race_nutrition import NutritionProductInput
from opencoach.planning.race_estimate import PastEffort
from opencoach.planning.race_plan import (
    RacePlanInput,
    build_race_plan,
)


TODAY = date(2026, 12, 6)


def race(**overrides) -> RacePlanInput:
    values = dict(
        name="Trail des Crêtes",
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


def efforts(*rows) -> tuple[PastEffort, ...]:
    return tuple(
        PastEffort(
            day=day, distance_km=km, elevation_gain_m=gain, moving_minutes=minutes,
            name="Sortie", provider="fit", provider_activity_id=str(index),
        )
        for index, (day, km, gain, minutes) in enumerate(rows)
    )


HARD_TRAILS = efforts(
    (date(2026, 3, 1), 30, 1000, 220),
    (date(2026, 4, 5), 34, 1100, 250),
    (date(2026, 5, 3), 28, 900, 200),
)


def test_best_past_efforts_replace_the_vma_estimate() -> None:
    plan = build_race_plan(race(past_efforts=HARD_TRAILS), today=TODAY)

    assert 290 <= plan.estimated_time_min_minutes <= 310
    assert 340 <= plan.estimated_time_max_minutes <= 400
    assert len(plan.reference_efforts) == 3
    assert "tes 3 meilleurs efforts comparables" in plan.summary
    assert "VMA" not in plan.summary
    # Aucune sortie longue récente : la fourchette s'élargit, et c'est dit.
    assert "encore courtes" in plan.summary


def test_training_race_keeps_a_calmer_target() -> None:
    plan = build_race_plan(
        race(past_efforts=HARD_TRAILS, target_time_minutes=420), today=TODAY
    )

    assert plan.verdict == "comfortable"
    assert plan.recommended_time_minutes == 420


def test_training_race_aims_for_controlled_finish_and_eats_for_it() -> None:
    plan = build_race_plan(race(), today=TODAY)
    content = sections(plan)

    assert plan.recommended_time_minutes == 460
    assert "Vise environ 7 h 40" in content["Stratégie"][0]
    assert "Sur environ 7 h 40" in content["Alimentation"][0]
    assert "finir en contrôle" in plan.summary


def test_primary_race_keeps_target_and_stays_under_threshold_on_long_climbs() -> None:
    plan = build_race_plan(race(priority="primary"), today=TODAY)
    content = sections(plan)

    assert plan.recommended_time_minutes == 360
    # 6 h de course : pas de montées au seuil, même pour l'objectif.
    assert any("157 bpm" in item for item in content["Intensité"])
    assert not any("168 bpm" in item for item in content["Intensité"])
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


def test_short_primary_race_allows_climbs_up_to_threshold() -> None:
    plan = build_race_plan(
        race(priority="primary", target_time_minutes=150), today=TODAY
    )

    assert any("168 bpm" in item for item in sections(plan)["Intensité"])
