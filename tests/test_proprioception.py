"""Séances de proprioception : contenu fixe, guidé, dans la bibliothèque."""

from fastapi.testclient import TestClient

from opencoach.api.app import create_app
from opencoach.coaching.proprioception import PROPRIOCEPTION_BREATH, PROPRIOCEPTION_ROUTINES
from opencoach.planning.sessions.library import build_session_library


def test_trois_seances_courtes_tenues_des_deux_cotes():
    assert [routine.key for routine in PROPRIOCEPTION_ROUTINES] == ["basics", "trail", "advanced"]
    for routine in PROPRIOCEPTION_ROUTINES:
        assert 8 <= routine.minutes <= 12
        assert len(routine.stretches) == 5
        for item in routine.stretches:
            assert item.how and item.avoid
    # Tout se fait sur une jambe, sauf la marche funambule.
    one_legged = [item for routine in PROPRIOCEPTION_ROUTINES for item in routine.stretches if item.sides == "jambe"]
    assert len(one_legged) == 14


def test_progression_du_plus_simple_au_plus_dur():
    basics, trail, advanced = PROPRIOCEPTION_ROUTINES
    assert not any("Saut" in item.name for item in basics.stretches)
    assert any("coussin" in item.name for item in trail.stretches)
    assert any("yeux fermés sur coussin" in item.name for item in advanced.stretches)


def test_famille_de_la_bibliotheque():
    family = next(item for item in build_session_library() if item.key == "proprioception")
    assert [session.name for session in family.sessions] == [routine.name for routine in PROPRIOCEPTION_ROUTINES]
    assert all(session.exercises and not session.preferable for session in family.sessions)


def test_api():
    routines = TestClient(create_app()).get("/api/coach/proprioception").json()["routines"]
    assert routines[0]["change_seconds"] == 15
    assert routines[1]["exercises"][0] == {
        "name": "Équilibre sur coussin", "sets": 2, "reps": "30 s par jambe",
        "how": PROPRIOCEPTION_ROUTINES[1].stretches[0].how, "avoid": PROPRIOCEPTION_ROUTINES[1].stretches[0].avoid,
        "breath": PROPRIOCEPTION_BREATH,
    }
