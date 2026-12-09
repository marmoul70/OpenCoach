"""Chaque exercice de renforcement a sa fiche d'exécution."""

from opencoach.coaching.session_guidance import _format_exercise_list
from opencoach.planning.sessions.prescription import strength as st
from opencoach.planning.sessions.prescription.exercise_guide import guide_for


def test_every_strength_exercise_has_a_guide():
    names = {
        exercise.name
        for library in (st._LOWER_BODY, st._CORE, st._UPPER_BODY, st._FULL_BODY)
        for exercises in library.values()
        for exercise in exercises
    }
    missing = sorted(name for name in names if guide_for(name) is None)
    assert missing == []


def test_session_sheet_shows_how_and_what_to_avoid():
    text = _format_exercise_list("Exercices : 1) Squat gobelet 3 × 12; 2) Inconnu 3 × 5. Récupération 60 s.")
    lines = text.splitlines()
    assert lines[1] == "1) Squat gobelet 3 × 12"
    assert lines[2].startswith("   → Charge tenue") and "À éviter :" in lines[2]
    assert lines[3] == "2) Inconnu 3 × 5"
