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


def _quality(session_type, targets):
    from datetime import date
    from uuid import uuid4

    from opencoach.integrations.intervals.workout_mapper import map_training_session_to_intervals
    from opencoach.models import TrainingSession

    easy = [{"reference": "heart_rate", "minimum": 140, "maximum": 150}]
    return map_training_session_to_intervals(TrainingSession(
        id=uuid4(), date=date(2026, 9, 8), type=session_type, sport_type="Run",
        title="Séance", description="Consignes.", duration_minutes=60, intensity="hard",
        heart_rate_zone=None,
        prescription={
            "intensity": {"targets": targets},
            "recovery_intensity": {"targets": easy},
            "work_structure": {"type": "intervals", "intervals": [
                {"repetitions": 4, "work_duration": 5, "work_unit": "minutes",
                 "recovery_duration": 1, "recovery_unit": "minutes"}]},
            "blocks": [
                {"name": "Échauffement", "phase": "warmup", "duration_minutes": 20},
                {"name": "Bloc", "phase": "main", "duration_minutes": 23},
                {"name": "Retour au calme", "phase": "cooldown", "duration_minutes": 12},
            ],
        },
    )).description


def test_seuil_en_repetitions_guide_a_l_allure():
    text = _quality("threshold", [
        {"reference": "heart_rate", "minimum": 163, "maximum": 170},
        {"reference": "vma_percent", "minimum": 82, "maximum": 87,
         "pace_fastest_seconds_per_km": 279.0, "pace_slowest_seconds_per_km": 289.0},
    ])
    assert "Échauffement\n- 20m 140-150bpm HR" in text
    assert "4x\n- 5m 4:39-4:49/km Pace" in text
    assert "Retour au calme\n- 12m 140-150bpm HR" in text


def test_test_de_terrain_sans_cible():
    text = _quality("physiological_test", [{"reference": "rpe", "minimum": 9, "maximum": 10}])
    assert "4x\n- 5m\n" in text
    assert "RPE" not in text
