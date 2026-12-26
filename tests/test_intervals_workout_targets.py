"""Cibles envoyées à Intervals.icu : allure sans FC, sortie longue ciblée."""

from opencoach.integrations.intervals.workout_mapper import _format_target


def test_allure_quand_le_profil_n_a_pas_de_fc():
    target = {"reference": "vma_percent", "minimum": 60, "maximum": 72,
              "pace_fastest_seconds_per_km": 411.0, "pace_slowest_seconds_per_km": 448.0}
    assert _format_target(target) == "6:51-7:28/km Pace"


def test_cardio_inchange():
    assert _format_target({"reference": "heart_rate", "minimum": 145, "maximum": 153}) == "145-153bpm HR"


def test_allure_incomplete_ignoree():
    assert _format_target({"reference": "vma_percent", "minimum": 60, "maximum": 72}) is None
