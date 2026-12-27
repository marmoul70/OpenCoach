"""« Ta forme », « Face à ta course » et « Sur 4 semaines » : comparer, jamais relire."""

from datetime import date

from opencoach.coaching.coach_reading import (
    FormFacts,
    PlannedPeak,
    RaceDemand,
    WeekVolume,
    form_reading,
    race_reading,
    trend_reading,
)

RACE = RaceDemand(
    "Course A", date(2030, 3, 10), 42, 1300, 360, planned_peak=PlannedPeak(200, date(2030, 2, 11)),
)


def test_derive_comparee_aux_sorties_longues_d_avant():
    reading = form_reading(FormFacts(
        "long_endurance", 120, average_heart_rate=141, drift_percent=4.0,
        usual_drift_percent=7.5, usual_drift_count=5,
    ))
    assert reading.about == "drift" and reading.tag == "endurance_progress"
    assert "moins dérivé que d'habitude" in reading.text and "4 % contre 7,5 %" in reading.text


def test_derive_forte_par_la_chaleur_n_est_pas_un_manque_de_niveau():
    reading = form_reading(FormFacts("long_endurance", 120, drift_percent=12.0, hot=True))
    assert "chaleur" in reading.text


def test_allure_a_fc_egale_sur_une_sortie_facile():
    reading = form_reading(FormFacts(
        "aerobic_easy", 50, pace_change_seconds=-9, efficiency_change=3.5, comparable_count=6,
    ))
    assert reading.about == "efficiency"
    assert reading.text.startswith("À FC égale, tu cours 9 s/km plus vite que sur tes 6 sorties comparables")


def test_repetitions_face_a_la_derniere_seance_du_meme_format():
    reading = form_reading(FormFacts("threshold", 55, repetition_change=2.4))
    assert reading.about == "reps" and "2,4 % plus rapides" in reading.text


def test_rien_a_comparer_rien_a_dire():
    assert form_reading(FormFacts("aerobic_easy", 45)) is None


def test_pic_annonce_celui_du_programme_et_delai_court_explique():
    short = RaceDemand(
        "Course A", date(2030, 3, 10), 42, 1300, 360, primary=False,
        planned_peak=PlannedPeak(175, date(2030, 2, 11)),
    )
    text = race_reading(short, today=date(2030, 1, 20), minutes=120, longest_minutes=130).text
    assert "le programme monte ta sortie longue jusqu'à 2 h 55, la semaine du 11 février" in text
    assert "moins que l'idéal pour cette course (3 h 20)" in text


def test_sans_pic_prevu_aucune_duree_annoncee():
    unknown = RaceDemand("Course A", date(2030, 3, 10), 42, 1300, 360)
    text = race_reading(unknown, today=date(2030, 1, 20), minutes=120, longest_minutes=130).text
    assert "la plus longue de tes six dernières semaines fait 2 h 10" in text
    assert "jusqu'à" not in text and "idéal" not in text


def test_ecart_a_la_course_duree_relief_estomac():
    reading = race_reading(
        RACE, today=date(2030, 1, 20), minutes=120, longest_minutes=130, climb_per_km=4,
        next_long_day=date(2030, 1, 27), next_long_minutes=145, fueled_long_runs=1,
    )
    text = reading.text
    assert "Course A (42 km, 1\u202f300 m D+, 6 h visées), J-49" in text
    assert "jusqu'à 3 h 20, la semaine du 11 février ; la plus longue de tes six dernières semaines fait 2 h 10" in text
    assert "Prochaine étape, dimanche : 2 h 25." in text
    assert "moins que l'idéal pour cette course (3 h 55)" in text
    assert "presque plat (4 m de D+ par km, la course en demande 31)" in text
    assert "mange dès 45 min, 60 g de glucides par heure (objectif course : 80 g/h)" in text


def test_a_trois_semaines_le_travail_est_fait():
    reading = race_reading(RACE, today=date(2030, 2, 25), minutes=100, longest_minutes=200, climb_per_km=4)
    assert "le travail est fait" in reading.text and "presque plat" not in reading.text


def test_pas_d_ecart_pour_une_course_courte_ou_lointaine():
    short = RaceDemand("Course B", date(2030, 3, 10), 10, 50, 50)
    assert race_reading(short, today=date(2030, 2, 1), minutes=90, longest_minutes=90) is None
    assert race_reading(RACE, today=date(2029, 9, 1), minutes=90, longest_minutes=90) is None


def test_quatre_semaines_avec_semaine_allegee():
    weeks = [WeekVolume(date(2030, 1, d), m, longest, r) for d, m, longest, r in (
        (6, 250, 100, False), (13, 290, 115, False), (20, 300, 125, False), (27, 200, 95, True),
    )]
    text = trend_reading(weeks).text
    assert text.startswith("Temps de course, semaine après semaine : 4 h 10 → 4 h 50 → 5 h → 3 h 20.")
    assert "voulue" in text


def test_quatre_semaines_qui_montent_et_sortie_longue_qui_s_allonge():
    weeks = [WeekVolume(date(2030, 1, d), m, longest) for d, m, longest in ((6, 200, 90), (13, 210, 95), (20, 220, 110), (27, 300, 130))]
    text = trend_reading(weeks).text
    assert "Ça monte nettement" in text
    assert "passée de 1 h 35 à 2 h 10" in text


def test_pas_de_tendance_sans_trois_semaines_courues():
    weeks = [WeekVolume(date(2030, 1, d), m, m) for d, m in ((6, 0), (13, 0), (20, 100), (27, 120))]
    assert trend_reading(weeks) is None
