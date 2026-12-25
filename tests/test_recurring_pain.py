"""Une gêne qui revient dans le Ressenti, et la séance de la veille."""

from datetime import date, timedelta

from opencoach.coaching.personal_advice import AthleteAdviceContext, build_personal_advice
from opencoach.coaching.recurring_pain import DoneSession, PainSignal, find_recurring_pain
from opencoach.models import TrainingSession

TODAY = date(2027, 3, 20)


def _days(*offsets):
    return [TODAY - timedelta(days=offset) for offset in offsets]


def test_trois_jours_meme_zone_et_lien_avec_la_descente():
    signals = [PainSignal(day, "knee", "right") for day in _days(1, 6, 12)]
    sessions = [DoneSession(day - timedelta(days=1), "downhill_specificity") for day in _days(1, 6, 12)]
    sessions.append(DoneSession(TODAY - timedelta(days=4), "aerobic_easy"))
    [pain] = find_recurring_pain(signals, sessions, today=TODAY)
    assert pain.days == 3 and pain.linked_family == "descente"
    assert pain.message.startswith("Ton genou droit est signalé 3 fois en trois semaines, à chaque fois le lendemain d'une séance de descente.")
    assert "kiné ou à un médecin" in pain.message


def test_pas_assez_de_jours_autre_cote_ou_gene_passee():
    two = [PainSignal(day, "knee", "right") for day in _days(1, 3)]
    assert find_recurring_pain(two, [], today=TODAY) == []
    split = [PainSignal(TODAY - timedelta(days=1), "knee", "left")] + two
    assert find_recurring_pain(split, [], today=TODAY) == []
    old = [PainSignal(day, "calf", "left") for day in _days(9, 12, 15)]
    assert find_recurring_pain(old, [], today=TODAY) == []
    outside = [PainSignal(day, "calf", "left") for day in _days(1, 22, 25)]
    assert find_recurring_pain(outside, [], today=TODAY) == []


def test_sans_lien_clair_et_accord_au_feminin():
    signals = [PainSignal(day, "ankle", "left") for day in _days(0, 5, 9)]
    sessions = [DoneSession(TODAY - timedelta(days=6), "long_endurance")]
    [pain] = find_recurring_pain(signals, sessions, today=TODAY)
    assert pain.linked_family is None
    assert pain.message.startswith("Ta cheville gauche est signalée 3 fois")
    assert "renforce la zone" in pain.message


def test_le_plus_souvent_et_pour_toi():
    signals = [PainSignal(day, "achilles", "both") for day in _days(1, 4, 8)]
    sessions = [DoneSession(day - timedelta(days=1), "vo2max") for day in _days(1, 4)]
    [pain] = find_recurring_pain(signals, sessions, today=TODAY)
    assert "le plus souvent le lendemain d'un fractionné rapide" in pain.message
    assert pain.message.startswith("Ton tendon d'Achille est signalé")
    session = TrainingSession(id=None, date=TODAY, type="aerobic_easy", sport_type="running", title="Footing", description="", duration_minutes=45)
    advice = build_personal_advice(session, AthleteAdviceContext(recurring_pain=(pain,)), today=TODAY)
    assert any(item.category == "pain" and item.title == "Une gêne qui revient" for item in advice)
    later = TrainingSession(id=None, date=TODAY + timedelta(days=3), type="aerobic_easy", sport_type="running", title="Footing", description="", duration_minutes=45)
    assert not any(item.category == "pain" for item in build_personal_advice(later, AthleteAdviceContext(recurring_pain=(pain,)), today=TODAY))
