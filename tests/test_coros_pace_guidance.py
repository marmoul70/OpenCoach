"""Séances d'allure : la montre guide le travail à l'allure, la FC reste un repère."""

from datetime import date
from uuid import uuid4

import pytest

from opencoach.integrations.coros.workout_mapper import map_training_session_to_coros
from opencoach.models import TrainingSession

_HEART = {"reference": "heart_rate", "minimum": 160, "maximum": 168, "unit": "bpm", "label": "FC"}
_VMA = {
    "reference": "vma_percent", "minimum": 82, "maximum": 87, "unit": "%",
    "derived": {"pace_seconds_per_km": {"fastest": 279, "slowest": 289}},
}
_WORK = {"targets": [_HEART, _VMA], "guidance": []}
_EASY = {"targets": [{**_HEART, "minimum": 130, "maximum": 145}], "guidance": []}


def _session(session_type: str) -> TrainingSession:
    return TrainingSession(
        id=uuid4(), date=date(2027, 1, 13), title="Séance", description="Objectif.",
        status="planned", type=session_type, sport_type="running", duration_minutes=55,
        prescription={
            "version": 2,
            "intensity": _WORK,
            "recovery_intensity": _EASY,
            "work_structure": {
                "type": "intervals",
                "intervals": [{
                    "repetitions": 4, "work_duration": 5, "work_unit": "minutes",
                    "recovery_duration": 1, "recovery_unit": "minutes",
                }],
            },
            "blocks": [
                {"name": "Échauffement", "phase": "warmup", "duration_minutes": 20, "intensity": _EASY},
                {"name": "Travail", "phase": "main", "duration_minutes": 23, "description": "4 × 5 min.", "intensity": _WORK},
                {"name": "Retour au calme", "phase": "cooldown", "duration_minutes": 12, "intensity": _EASY},
            ],
        },
    )


def _steps(sections):
    for section in sections:
        if section.get("intervalGroup"):
            yield from _steps(section["sets"])
        else:
            yield section


@pytest.mark.parametrize("session_type", ["threshold", "aerobic_endurance", "vo2max"])
def test_le_travail_est_guide_a_l_allure(session_type) -> None:
    payload = map_training_session_to_coros(_session(session_type)).course
    steps = list(_steps(payload["sections"]))
    work = [step for step in steps if step["sectionType"] == 2]
    others = [step for step in steps if step["sectionType"] != 2]
    assert work and all(
        (step["intensityType"], step["intensityValueStart"], step["intensityValueEnd"]) == (2, 279, 289)
        for step in work
    )
    # Échauffement, récupérations et retour au calme : toujours à la FC.
    assert others and all(step.get("intensityType") == 1 for step in others)
    assert "FC repère : 160–168 bpm." in payload["courseDescription"]
    assert "Allure visée" not in payload["courseDescription"]


def test_une_sortie_facile_reste_a_la_fc() -> None:
    steps = list(_steps(map_training_session_to_coros(_session("long_endurance")).course["sections"]))
    assert all(step.get("intensityType") == 1 for step in steps)
