"""Débrief étape par étape : chaque partie de la séance face au programme."""

from opencoach.coaching.step_review import DoneStep, planned_steps, review_steps

HR_EASY = {"targets": [{"reference": "heart_rate", "minimum": 140, "maximum": 150, "unit": "bpm"}]}
PACE_WORK = {"targets": [
    {"reference": "heart_rate", "minimum": 160, "maximum": 168, "unit": "bpm"},
    {"reference": "vma_percent", "minimum": 83, "maximum": 86, "pace_fastest_seconds_per_km": 280.0,
     "pace_slowest_seconds_per_km": 290.0},
]}


def _threshold() -> dict:
    return {
        "blocks": [
            {"phase": "warmup", "duration_minutes": 20, "intensity": HR_EASY},
            {"phase": "main", "duration_minutes": 23},
            {"phase": "cooldown", "duration_minutes": 10, "intensity": HR_EASY},
        ],
        "work_structure": {"type": "intervals", "intervals": [
            {"repetitions": 3, "work_duration": 5, "work_unit": "minutes", "recovery_duration": 1, "recovery_unit": "minutes"},
        ]},
        "intensity": PACE_WORK,
        "recovery_intensity": HR_EASY,
    }


def _rep(pace: float, seconds: float = 300, rate: float = 162) -> DoneStep:
    return DoneStep(seconds=seconds, meters=seconds / pace * 1000, average_heart_rate=rate)


def test_etapes_prevues_dans_l_ordre_de_la_montre():
    kinds = [step.kind for step in planned_steps("threshold", _threshold())]
    assert kinds == ["warmup", "work", "recovery", "work", "recovery", "work", "cooldown"]


def test_seance_de_seuil_lue_tour_par_tour():
    laps = [
        DoneStep(1200, 3300, 135), _rep(285), DoneStep(60, 150, 150), _rep(284),
        DoneStep(60, 140, 150), _rep(270, rate=166), DoneStep(600, 1700, 148),
    ]
    review = review_steps("threshold", _threshold(), laps)
    assert review is not None and review.source == "laps"
    verdicts = [row.verdict for row in review.rows]
    assert verdicts == ["ok", "ok", "ok", "ok", "ok", "fast", "ok"]
    assert "Trop rapide : 4:30" in review.rows[5].note
    assert "2 répétitions sur 3 dans la cible ; à revoir : n° 3." in review.summary


def test_repetition_trop_lente_avec_fc_deja_haute():
    laps = [DoneStep(1200, 3300, 135), _rep(285), DoneStep(60, 150), _rep(305, rate=170), DoneStep(60, 150),
            _rep(285), DoneStep(600, 1700, 148)]
    row = review_steps("threshold", _threshold(), laps).rows[3]
    assert row.verdict == "slow"
    assert "trop ambitieuse" in row.note


def test_retour_au_calme_arrete_plus_tot_n_empeche_pas_la_lecture():
    prescription = {"blocks": [
        {"phase": "warmup", "duration_minutes": 20, "intensity": HR_EASY},
        {"phase": "main", "duration_minutes": 70, "intensity": HR_EASY},
        {"phase": "cooldown", "duration_minutes": 10, "intensity": HR_EASY},
    ]}
    laps = [DoneStep(1200, 3400, 130), DoneStep(5400, 15000, 144), DoneStep(250, 700, 146)]
    review = review_steps("long_endurance", prescription, laps)
    assert review.source == "laps"
    assert [row.verdict for row in review.rows] == ["ok", "long", "short"]
    assert review.summary == "À revoir : corps de séance (allongé), retour au calme (écourté)."


def test_sortie_facile_decoupee_au_temps_et_kilometres_trop_hauts():
    prescription = {"blocks": [{"phase": "main", "duration_minutes": 40, "intensity": HR_EASY}]}
    time = [float(second) for second in range(0, 2401, 10)]
    rates = [145.0 if second < 900 or second > 1500 else 158.0 for second in time]
    distance = [second * 2.8 for second in time]
    laps = [DoneStep(357, 1000, 145) for _ in range(6)] + [DoneStep(357, 1000, 158), DoneStep(357, 1000, 157)]
    review = review_steps("aerobic_easy", prescription, laps, time=time, heart_rate=rates, distance=distance)
    assert review.source == "time"
    row = review.rows[0]
    assert row.label == "La sortie"
    assert row.verdict == "high" and "16e minute" in row.note
    assert review.notes == ("Kilomètres 7 et 8 au-dessus de ta zone (158 / 157 bpm pour 150 max).",)


def test_courir_plus_doucement_n_est_pas_une_faute():
    prescription = {"blocks": [{"phase": "main", "duration_minutes": 40, "intensity": HR_EASY}]}
    time = [float(second) for second in range(0, 2401, 10)]
    review = review_steps(
        "aerobic_easy", prescription, [], time=time, heart_rate=[125.0] * len(time),
        distance=[second * 2.5 for second in time],
    )
    assert review.rows[0].verdict == "ok"
    assert review.summary == "Chaque partie de la séance est conforme au programme."


def test_rien_sans_programme():
    assert review_steps("aerobic_easy", None, [DoneStep(600, 2000)]) is None
