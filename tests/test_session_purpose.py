"""Pourquoi une séance tombe ce jour-là : règles pures, données neutres."""

from datetime import date

from opencoach.coaching.session_purpose import PurposeInputs, PurposeRace, session_purpose
from opencoach.models import TrainingSession

TRAIL = PurposeRace("Trail test", date(2030, 4, 20), 40.0, 1500.0)


def _s(day, type_, title="Séance", minutes=60):
    return TrainingSession(
        id=None, date=date(2030, 3, day), type=type_, sport_type="Run", title=title,
        description="", duration_minutes=minutes, intensity="easy",
    )


def test_footing_au_lendemain_de_la_sortie_longue():
    week = (_s(10, "long_endurance", minutes=140), _s(11, "aerobic_easy", minutes=80))
    text = session_purpose(PurposeInputs(session=week[1], week=week, phase="build", phase_week=2, week_type="loading"))
    assert text.startswith("Développement, semaine 2. Au lendemain de la sortie longue")


def test_footing_veille_de_seance_cle():
    week = (_s(4, "aerobic_easy"), _s(5, "threshold", "Travail au seuil"))
    text = session_purpose(PurposeInputs(session=week[0], week=week))
    assert text == (
        "Veille de « travail au seuil », elle doit rester vraiment facile pour que tu y "
        "arrives frais. C'est demain que ça compte."
    )


def test_semaine_allegee_sortie_longue_plus_courte():
    session = _s(17, "long_endurance", minutes=100)
    text = session_purpose(PurposeInputs(
        session=session, week=(session,), week_type="recovery", previous_long_minutes=140, race=TRAIL,
    ))
    assert text == (
        "Semaine allégée. Plus courte que la précédente (2 h 20) pour assimiler, en gardant "
        "l'habitude de la durée."
    )


def test_seance_cle_en_cote_pour_un_trail():
    session = _s(6, "uphill_threshold")
    text = session_purpose(PurposeInputs(session=session, week=(session,), race=TRAIL))
    assert text.endswith("là où se font les écarts en trail.")
    assert text.startswith("La séance clé de la semaine")


def test_renforcement_pour_un_trail():
    session = _s(6, "strength_lower_body")
    text = session_purpose(PurposeInputs(session=session, week=(session,), phase="base", race=TRAIL))
    assert text.startswith("Base. Des jambes solides encaissent mieux les descentes de Trail test")


def test_semaine_de_course():
    session = _s(15, "threshold")
    race = PurposeRace("Course test", date(2030, 3, 17), 10.0, 50.0)
    text = session_purpose(PurposeInputs(session=session, week=(session,), race=race))
    assert text.startswith("Semaine de course (Course test dans 2 jours) : un rappel court")


def test_lundi_apres_la_sortie_longue_du_dimanche():
    sunday = TrainingSession(
        id=None, date=date(2030, 3, 10), type="long_endurance", sport_type="Run", title="Sortie longue",
        description="", duration_minutes=140, intensity="easy",
    )
    monday = _s(11, "aerobic_easy")
    text = session_purpose(PurposeInputs(session=monday, week=(sunday, monday), week_type="recovery"))
    assert text.startswith("Semaine allégée. Au lendemain de la sortie longue")
