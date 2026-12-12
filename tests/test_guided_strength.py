"""Exercices transmis au mode guidé de la page d'une séance."""

from types import SimpleNamespace

from opencoach.api.training_sessions import _strength_exercises


def session(type_, description):
    return SimpleNamespace(type=type_, prescription={"work_structure": {"description": description}})


def test_exercices_avec_leur_fiche():
    exercises = _strength_exercises(
        session(
            "strength_core",
            "Exercices : 1) Gainage latéral 3 × 20 s par côté; 2) Dead bug 3 × 10. "
            "Récupération 60 à 90 s entre les séries, exécution lente et contrôlée.",
        )
    )
    assert [(item.name, item.sets, item.reps) for item in exercises] == [
        ("Gainage latéral", 3, "20 s par côté"),
        ("Dead bug", 3, "10"),
    ]
    assert all(item.how and item.avoid for item in exercises)


def test_pas_de_mode_guide_sans_exercices_detailles():
    assert _strength_exercises(session("strength_core", "Bloc contrôlé pendant 20 min.")) == []
    assert _strength_exercises(session("threshold", "Exercices : 1) Pompes 3 × 10.")) == []
    assert _strength_exercises(SimpleNamespace(type="strength_core", prescription=None)) == []
