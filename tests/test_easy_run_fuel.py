"""Sortie facile : rien à manger sous 1 h 40, départ doux par temps frais."""

from datetime import date
from uuid import uuid4

from opencoach.coaching.personal_advice import (
    AthleteAdviceContext,
    WeatherSummary,
    build_personal_advice,
    fuel_needs,
)
from opencoach.models import TrainingSession

COLD = WeatherSummary(
    min_temperature_c=2, max_temperature_c=4, max_precipitation_probability=0,
    total_precipitation_mm=0, max_wind_kmh=10,
)


def _session(type_, minutes):
    return TrainingSession(
        id=uuid4(), date=date(2030, 3, 5), type=type_, sport_type="Run", title="Séance",
        description="", duration_minutes=minutes, intensity="easy",
    )


def test_pas_de_ravitaillement_sur_une_endurance_facile_courte():
    assert fuel_needs(_session("aerobic_easy", 80), AthleteAdviceContext()) is None
    assert fuel_needs(_session("aerobic_easy", 110), AthleteAdviceContext()) is not None
    assert fuel_needs(_session("long_endurance", 80), AthleteAdviceContext()) is not None


def test_temps_frais_sans_echauffement_pour_une_sortie_facile():
    advice = build_personal_advice(
        _session("aerobic_easy", 60), AthleteAdviceContext(weather=COLD), today=date(2030, 3, 5)
    )
    weather = next(item for item in advice if item.category == "weather")
    assert "pars tout doucement les premières minutes" in weather.message
    assert "échauffement" not in weather.message
