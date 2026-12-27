"""« Comment j'ai construit ta semaine » : règles pures."""

from datetime import date

from opencoach.coaching.week_shape import LostDay, PlannedSession, week_shape_note

SESSIONS = (
    PlannedSession("aerobic_endurance", "Endurance active (seuil 1)"),
    PlannedSession("uphill_threshold", "Seuil en montée"),
    PlannedSession("long_endurance", "Sortie longue"),
)


def test_jour_ferie_explique_ce_qui_saute():
    note = week_shape_note(
        usual_weekdays=(1, 3, 4, 6), usual_sessions=4,
        lost=(LostDay(date(2027, 1, 1), "holiday"),), sessions=SESSIONS,
    )
    assert note.startswith("Le 1er janvier tombe sur un de tes jours d'entraînement : il t'en reste trois au lieu de quatre")
    assert "Le renfo et les footings faciles sautent cette fois" in note
    assert "page Renfo" in note


def test_rien_si_la_semaine_a_sa_forme_habituelle():
    assert week_shape_note(usual_weekdays=(1, 3, 4, 6), usual_sessions=3, lost=(), sessions=SESSIONS) is None
    # Jour perdu hors des jours d'entraînement : rien à expliquer.
    assert week_shape_note(
        usual_weekdays=(1, 3, 6), usual_sessions=4,
        lost=(LostDay(date(2027, 1, 1), "holiday"),), sessions=SESSIONS,
    ) is None


def test_semaine_reduite_par_l_athlete_ignoree():
    assert week_shape_note(
        usual_weekdays=(1, 3, 4, 6), usual_sessions=4,
        lost=(LostDay(date(2027, 1, 1), "holiday"),), sessions=SESSIONS, reduced_by_athlete=True,
    ) is None


def test_arret_et_absence():
    stop = week_shape_note(
        usual_weekdays=(1, 3, 4, 6), usual_sessions=4,
        lost=(LostDay(date(2027, 1, 5), "stop"),), sessions=SESSIONS,
    )
    assert stop.startswith("Ton arrêt couvre une partie de la semaine")
    away = week_shape_note(
        usual_weekdays=(0, 1, 3, 4, 6), usual_sessions=5,
        lost=(LostDay(date(2027, 1, 5), "absence"),),
        sessions=SESSIONS + (PlannedSession("strength_core", "Renforcement"),),
    )
    assert "Les footings faciles sautent" in away
    assert "page Renfo" not in away
