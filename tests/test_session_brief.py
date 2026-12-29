"""Essentiel d'une séance : repères, consigne clé, cases et prises."""

from dataclasses import replace
from datetime import date
from uuid import uuid4

import pytest

from opencoach.coaching.personal_advice import (
    AthleteAdviceContext,
    CheckinSummary,
    ShoeSummary,
    StockedProduct,
    WeatherSummary,
    build_personal_advice,
)
from opencoach.coaching.session_brief import (
    build_session_brief,
    intake_minutes,
    pick_products,
    split_long_run_finish,
    step_cue,
    step_guide,
)
from opencoach.coaching.session_guidance import (
    SessionGuidanceIntensityTarget,
    SessionGuidanceStep,
    build_session_guidance,
)
from opencoach.models import TrainingSession

TODAY = date(2026, 1, 14)
COMPOTE = StockedProduct("compote", "Compote pomme", 20, 10)
GEL = StockedProduct("gel", "Gel citron", 25, 4)


def session(kind: str, minutes: int = 55, **extra) -> TrainingSession:
    return TrainingSession(
        id=uuid4(), date=TODAY, type=kind, sport_type="Run", title="Séance", description="",
        duration_minutes=minutes, intensity="easy", **extra,
    )


def brief(item: TrainingSession, context: AthleteAdviceContext):
    advice = build_personal_advice(item, context, today=TODAY)
    return build_session_brief(item, build_session_guidance(item), advice, context)


def tile(result, category: str):
    return next((item for item in result.tiles if item.category == category), None)


@pytest.mark.parametrize(("kind", "phase", "expected"), [
    ("threshold", "main", "pace"),
    ("threshold", "warmup", "heart_rate"),
    ("long_endurance", "main", "heart_rate"),
    ("uphill_strength", "main", "rpe"),
    ("strength_core", "main", "rpe"),
])
def test_step_guide_follows_the_watch(kind, phase, expected):
    assert step_guide(kind, phase) == expected


def test_short_session_needs_only_water_and_shows_four_tiles():
    result = brief(session("threshold"), AthleteAdviceContext(
        shoes=(ShoeSummary("Marque Route", "road"),),
        weather=WeatherSummary(4, 9, 80),
    ))
    assert [item.category for item in result.tiles] == ["nutrition", "equipment", "weather", "terrain"]
    assert tile(result, "nutrition").title == "De l'eau suffit"
    assert tile(result, "weather").title == "4 à 9 °C, pluie"
    assert tile(result, "weather").detail == "Couvre mains et oreilles, veste légère"
    assert result.fuel_minutes == ()
    assert result.key_title == "Le premier bloc doit te sembler facile."


def test_missing_shoes_and_weather_are_left_out():
    result = brief(session("threshold"), AthleteAdviceContext())
    assert [item.category for item in result.tiles] == ["nutrition", "terrain"]


def test_worn_shoe_is_flagged():
    shoe = ShoeSummary("Marque Route", "road", distance_km=712, warning_distance_km=700)
    result = brief(session("aerobic_easy"), AthleteAdviceContext(shoes=(shoe,)))
    assert tile(result, "equipment").detail == "712 km : vérifie l'usure"


def test_long_run_uses_the_stock():
    result = brief(session("long_endurance", 140), AthleteAdviceContext(
        carbohydrates_per_hour=60, fluids_per_hour=600, stocked_products=(GEL, COMPOTE),
    ))
    nutrition = tile(result, "nutrition")
    assert nutrition.title == "1,4 L d'eau, 5 prises"
    assert nutrition.detail == "3 compotes et 2 gels de ta réserve"
    assert "Compote pomme" in nutrition.text
    assert len(result.fuel_minutes) == 5
    assert result.fuel_minutes[0] == 30
    assert result.fuel_minutes[-1] <= 130


def test_short_stock_says_what_is_missing():
    result = brief(session("long_endurance", 140), AthleteAdviceContext(
        carbohydrates_per_hour=60, stocked_products=(replace(GEL, servings=1),),
    ))
    nutrition = tile(result, "nutrition")
    assert nutrition.detail == "1 gel de ta réserve"
    assert "Il manque environ 85 g" in nutrition.text


def test_without_stock_the_carbs_are_given():
    result = brief(session("long_endurance", 140), AthleteAdviceContext(carbohydrates_per_hour=60))
    assert tile(result, "nutrition").detail == "Environ 110 g de glucides"
    assert result.fuel_minutes == (30, 55, 80, 105, 130)


def test_caffeine_is_kept_for_races():
    strong = StockedProduct("gel", "Gel café", 25, 20, caffeine_mg=80)
    assert pick_products((strong, GEL), carbs_g=40, max_intakes=5) == [(GEL, 2)]


@pytest.mark.parametrize("duration", range(75, 400, 5))
@pytest.mark.parametrize("count", [None, 1, 2, 3, 6])
def test_intakes_stay_inside_the_session(duration, count):
    if count:
        count = min(count, (duration - 40) // 20 + 1)
    minutes = intake_minutes(duration, count)
    assert minutes and minutes[0] >= 30
    assert list(minutes) == sorted(set(minutes))
    assert minutes[-1] <= duration - 5


def test_pain_replaces_the_key_advice():
    result = brief(session("threshold"), AthleteAdviceContext(
        latest_checkin=CheckinSummary(TODAY, energy_rating=4, pain_wellness_rating=1),
    ))
    assert result.key_alert
    assert result.key_detail.startswith("Tu as signalé une douleur")


def test_strength_has_no_tiles():
    result = brief(session("strength_core", 20), AthleteAdviceContext())
    assert result.tiles == ()
    assert result.key_title == "Le geste avant la durée."


def target(reference, low, high, fast=None, slow=None):
    return SessionGuidanceIntensityTarget(
        reference, "Z2", low, high, "bpm",
        pace_fastest_seconds_per_km=fast, pace_slowest_seconds_per_km=slow,
    )


def test_long_run_finish_becomes_its_own_step():
    item = session("long_endurance", 140)
    step = SessionGuidanceStep(
        title="Endurance longue",
        description=(
            "Effort continu. Fin progressive : 20 dernières min en endurance active. "
            "Cible de ces minutes : 140–150 bpm, 5:00–5:20 /km. Privilégier la régularité."
        ),
        duration_minutes=105,
        intensity_targets=(
            target("heart_rate", 130, 150), target("vma_percent", 60, 70, 342.8, 400),
        ),
    )
    first, last = split_long_run_finish(item, (step,))
    assert (first.duration_minutes, last.duration_minutes) == (85, 20)
    assert first.description == "Effort continu. Privilégier la régularité."
    assert last.title == "Fin progressive"
    assert step_guide(item.type, "main", first.title) == "heart_rate"
    assert step_guide(item.type, "main", last.title) == "pace"
    assert step_cue(item, last, "main") == "Un peu plus vite, sans forcer"
    heart_rate, pace = last.intensity_targets
    assert (heart_rate.minimum, heart_rate.maximum) == (140, 150)
    assert (pace.pace_fastest_seconds_per_km, pace.pace_slowest_seconds_per_km) == (300, 320)


def test_long_run_blocks_are_said_under_the_target():
    item = session("long_endurance", 120)
    form = "2 × 15 min au seuil 1 (SV1), récup 5 min facile, au milieu de la sortie."
    step = SessionGuidanceStep(title="Endurance longue", description=f"Effort. {form}", duration_minutes=90)
    assert split_long_run_finish(item, (step,)) == (step,)
    assert step_cue(item, step, "main") == form.rstrip(".")


def test_long_run_before_a_night_race_suggests_a_night_try():
    from datetime import time

    from opencoach.coaching.personal_advice import RaceSummary

    night = RaceSummary(
        name="Course A", date=date(2026, 2, 21), priority="training", distance_km=42.0,
        elevation_gain_m=1300.0, target_time_minutes=360, start_time=time(19, 30),
    )
    result = brief(session("long_endurance", 140), AthleteAdviceContext(next_race=night))
    assert result.key_title == "Un essai de nuit"
    assert "Course A part à 19 h 30" in result.key_detail
    day = replace(night, start_time=time(8, 0))
    assert brief(session("long_endurance", 140), AthleteAdviceContext(next_race=day)).key_title != "Un essai de nuit"
