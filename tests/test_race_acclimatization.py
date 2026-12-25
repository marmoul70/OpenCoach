"""Chaleur et altitude d'une course : quand et comment s'y préparer."""

from datetime import date, timedelta

from opencoach.planning.race_acclimatization import (
    altitude_acclimatization,
    course_altitude,
    heat_acclimatization,
)

RACE = date(2027, 7, 10)


def test_chaleur_seulement_si_chaud_et_dans_le_mois():
    assert heat_acclimatization(race_date=RACE, today=RACE - timedelta(days=20), max_temperature_c=22, forecast=False) is None
    assert heat_acclimatization(race_date=RACE, today=RACE - timedelta(days=40), max_temperature_c=30, forecast=False) is None
    assert heat_acclimatization(race_date=RACE, today=RACE - timedelta(days=20), max_temperature_c=None, forecast=False) is None


def test_chaleur_a_commencer_puis_en_cours_puis_trop_tard():
    upcoming = heat_acclimatization(race_date=RACE, today=RACE - timedelta(days=20), max_temperature_c=26, forecast=False)
    assert upcoming.status == "upcoming" and upcoming.level == "warm"
    assert "26 juin" in upcoming.summary and "7 juillet" in upcoming.summary
    assert "d'habitude" in upcoming.summary
    active = heat_acclimatization(race_date=RACE, today=RACE - timedelta(days=10), max_temperature_c=31, forecast=True)
    assert active.status == "active" and active.level == "hot" and "31\u00a0°C prévus" in active.summary
    assert any("sorties faciles" in line for line in active.lines)
    late = heat_acclimatization(race_date=RACE, today=RACE - timedelta(days=2), max_temperature_c=31, forecast=True)
    assert late.status == "late"
    assert any("Pars plus doucement" in line for line in late.lines)


def test_altitude_du_parcours():
    flat = [(index * 100.0, 300.0) for index in range(50)]
    assert altitude_acclimatization(max_altitude_m=course_altitude(flat)[0], share_above_mid=course_altitude(flat)[1]) is None
    mountain = [(index * 100.0, 1200.0 + index * 30) for index in range(50)]
    top, share = course_altitude(mountain)
    assert top == 2670 and 0.5 < share < 0.8
    found = altitude_acclimatization(max_altitude_m=top, share_above_mid=share)
    assert found.level == "very_high" and "2\u202f670\u00a0m" in found.summary and "au-dessus de 1\u202f500\u00a0m" in found.summary
    assert any("2 500 m" in line for line in found.lines)
    assert course_altitude([(0.0, None), (10.0, None)]) is None
