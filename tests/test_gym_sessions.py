"""Musculation à la carte : bras, pectoraux, haut du corps, corps entier."""

from fastapi.testclient import TestClient

from opencoach.api.app import create_app
from opencoach.coaching.breathing import strength_breath
from opencoach.coaching.gym_sessions import GYM_SESSIONS
from opencoach.planning.sessions.library import build_session_library
from opencoach.planning.sessions.prescription.exercise_guide import guide_for


def test_cinq_seances_completes_et_tenables():
    assert [session.key for session in GYM_SESSIONS] == ["arms", "chest", "upper", "full", "legs", "bodyweight"]
    for session in GYM_SESSIONS:
        assert 5 <= len(session.exercises) <= 6
        # Durée réelle en circuit (transitions de 15 s, 90 s entre deux tours) : une vingtaine de minutes.
        assert 15 <= session.minutes <= 35
        for exercise in session.exercises:
            assert guide_for(exercise.name), exercise.name


def test_souffle_propre_aux_nouveaux_gestes():
    assert strength_breath("Extension triceps au-dessus de la tête").startswith("Souffle en tendant")
    assert strength_breath("Élévations latérales").startswith("Souffle en ouvrant")
    assert strength_breath("Écarté au sol").startswith("Souffle en ouvrant")
    assert strength_breath("Curl marteau").startswith("Souffle en montant")


def test_famille_de_la_bibliotheque():
    family = next(item for item in build_session_library() if item.key == "gym")
    assert [session.name for session in family.sessions] == [session.name for session in GYM_SESSIONS]
    assert all(session.exercises and not session.preferable for session in family.sessions)
    assert family.sessions[0].phases == (f"{GYM_SESSIONS[0].minutes} min", "Deux haltères et une chaise.")


def test_api_au_format_du_renforcement_guide():
    sessions = TestClient(create_app()).get("/api/coach/gym").json()["sessions"]
    arms = sessions[0]
    assert arms["name"] == "Bras"
    assert arms["exercises"][0] == {
        "name": "Curl biceps haltères", "sets": 3, "reps": "12",
        "how": guide_for("Curl biceps haltères").how, "avoid": guide_for("Curl biceps haltères").avoid,
        "breath": strength_breath("Curl biceps haltères"),
    }
