"""Gammes d'échauffement, exercices de respiration et consignes de souffle."""

from datetime import date
from uuid import uuid4

from fastapi.testclient import TestClient

from opencoach.api.app import create_app
from opencoach.coaching.breathing import (
    BREATHING_EXERCISES,
    running_breath_advice,
    strength_breath,
)
from opencoach.coaching.drills import DRILL_ROUTINES, drills_for
from opencoach.coaching.session_guidance import build_session_guidance
from opencoach.models import TrainingSession
from opencoach.planning.sessions.library import build_session_library
from opencoach.planning.sessions.prescription import strength as st


def test_gammes_courtes_et_completes():
    for routine in DRILL_ROUTINES:
        assert 3 <= routine.minutes <= 6
        assert all(item.how and item.avoid for item in routine.stretches)
        # Les gammes finissent toujours par des accélérations.
        assert routine.stretches[-1].name == "Accélérations progressives"


def test_gammes_seulement_avant_une_seance_rapide():
    assert drills_for("threshold") == "classic"
    assert drills_for("threshold", trail=True) == "trail"
    assert drills_for("uphill_strength") == "trail"
    assert drills_for("pre_race_activation") == "short"
    for easy in ("aerobic_easy", "long_endurance", "recovery", "strength_core", "rest"):
        assert drills_for(easy) is None


def test_chaque_exercice_de_renforcement_a_sa_consigne_de_souffle():
    names = {
        exercise.name
        for library in (st._LOWER_BODY, st._CORE, st._UPPER_BODY, st._FULL_BODY)
        for variants in library.values()
        for exercise in variants
    }
    assert names
    for name in names:
        assert strength_breath(name)
    assert "bloque" in strength_breath("Gainage frontal")
    assert strength_breath("Pompes (sur les genoux si besoin)").startswith("Inspire en descendant")
    assert strength_breath("Squat gobelet").startswith("Inspire en descendant")


def test_conseil_de_souffle_dans_la_fiche_d_une_course():
    session = TrainingSession(
        id=uuid4(), date=date(2027, 1, 13), title="Seuil", description="", status="planned",
        type="threshold", sport_type="running", duration_minutes=60,
    )
    advice = build_session_guidance(session).execution_advice
    assert sum(text.startswith("Respiration :") for text in advice) == 1
    assert running_breath_advice("strength_core") is None


def test_respiration_et_bibliotheque():
    assert all(item.minutes <= 5 and item.inhale and item.exhale for item in BREATHING_EXERCISES)
    families = {family.key: family for family in build_session_library()}
    assert [s.name for s in families["drills"].sessions] == [r.name for r in DRILL_ROUTINES]
    assert len(families["breathing"].sessions) == len(BREATHING_EXERCISES) + 1


def test_api():
    client = TestClient(create_app())
    drills = client.get("/api/coach/drills").json()["routines"]
    assert drills[0]["change_seconds"] == 20 and drills[0]["exercises"][0]["breath"]
    breathing = client.get("/api/coach/breathing").json()
    assert breathing["exercises"][0]["key"] == "coherence" and breathing["running_tips"]
