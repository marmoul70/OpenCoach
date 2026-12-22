"""Briefing du jour : décision du coach expliquée avec les chiffres."""

from opencoach.coaching.daily_briefing import (
    BriefingCheckIn,
    BriefingSession,
    BriefingSignal,
    build_daily_briefing,
)

NORMAL = (
    BriefingSignal("hrv", "normal", 49.0, 41.0),
    BriefingSignal("resting_hr", "normal", 51.0, 54.0),
    BriefingSignal("sleep_duration", "normal", 34740.0, 30000.0),
    BriefingSignal("training_load", "normal", 5.0, None),
)


def _session(**changes):
    values = dict(
        title="Endurance facile",
        type="aerobic_easy",
        status="planned",
        duration_minutes=55,
        heart_rate_zone="Z2: 145–153 bpm",
        action="keep",
        reason="Disponibilité suffisante pour conserver la séance planifiée.",
    )
    values.update(changes)
    return BriefingSession(**values)


def test_feu_vert_avec_les_chiffres():
    lines = build_daily_briefing(
        signals=NORMAL, data_age_days=0, sessions=(_session(),), checkin=None
    )
    assert lines == (
        "Récupération : VFC 49 ms (ta norme 41), FC repos 51 (norme 54), "
        "sommeil 9 h 39 — tout est dans ta norme.",
        "Feu vert pour Endurance facile (55 min) : reste en Z2 (145–153 bpm).",
    )


def test_signal_d_alerte_et_ressenti_rendent_prudent():
    signals = (BriefingSignal("hrv", "warning", 31.0, 41.0), *NORMAL[1:])
    lines = build_daily_briefing(
        signals=signals,
        data_age_days=1,
        sessions=(_session(type="vo2max", title="Fractionné", heart_rate_zone=None),),
        checkin=BriefingCheckIn(energy_rating=4, pain_rating=5, illness=False),
    )
    assert lines[0].startswith("Récupération (nuit précédente) : VFC 31 ms")
    assert lines[0].endswith("à surveiller : VFC basse.")
    assert lines[1] == "Ressenti du jour : bonne énergie, aucune gêne."
    assert lines[2].startswith("Feu vert prudent pour Fractionné")
    assert "inverse-la avec une plus facile ou annule-la" in lines[2]


def test_alerte_sans_reecrire_la_seance():
    [_, line] = build_daily_briefing(
        signals=NORMAL,
        data_age_days=0,
        sessions=(
            _session(
                title="Sortie longue",
                type="long_endurance",
                duration_minutes=100,
                action="caution",
                reason="Ta récupération est basse aujourd'hui.",
            ),
        ),
        checkin=None,
    )
    assert line == (
        "Ta récupération est basse aujourd'hui. Garde Sortie longue (1 h 40) seulement si "
        "tu te sens bien ; sinon, inverse-la avec une séance plus facile ou annule-la."
    )


def test_jour_sans_seance_et_sans_mesure():
    lines = build_daily_briefing(
        signals=(), data_age_days=0, sessions=(), checkin=None
    )
    assert lines == (
        "Pas de séance prévue aujourd'hui : profite du repos, "
        "une marche ou de la mobilité suffisent.",
    )


def test_seance_deja_faite():
    [_, line] = build_daily_briefing(
        signals=NORMAL,
        data_age_days=0,
        sessions=(_session(status="completed"),),
        checkin=None,
    )
    assert line.startswith("Endurance facile : faite, bravo.")


def test_mesure_en_alerte_mais_athlete_en_forme():
    """Ressenti au top : le coach le dit au lieu de faire croire à de la fatigue."""
    [_, checkin_line, line] = build_daily_briefing(
        signals=NORMAL,
        data_age_days=0,
        sessions=(
            _session(
                title="Sortie longue",
                type="long_endurance",
                duration_minutes=140,
                action="caution",
                reason="À surveiller : ta FC de repos est au-dessus de ta norme.",
            ),
        ),
        checkin=BriefingCheckIn(energy_rating=5, pain_rating=5, illness=False),
    )
    assert checkin_line == "Ressenti du jour : plein d'énergie, aucune gêne."
    assert line.startswith(
        "À surveiller : ta FC de repos est au-dessus de ta norme. Tu te sens bien : "
        "garde Sortie longue (2 h 20) en restant à l'écoute"
    )


def test_une_note_de_quatre_ne_rend_pas_prudent():
    lines = build_daily_briefing(
        signals=NORMAL,
        data_age_days=0,
        sessions=(_session(type="aerobic_easy", title="Footing", heart_rate_zone=None),),
        checkin=BriefingCheckIn(energy_rating=4, pain_rating=4, illness=False),
    )
    assert lines[-1].startswith("Feu vert pour Footing")


def test_seance_gardee_grace_au_ressenti():
    signals = (BriefingSignal("resting_hr", "critical", 61.0, 53.0), *NORMAL[2:])
    lines = build_daily_briefing(
        signals=signals,
        data_age_days=0,
        sessions=(
            _session(
                title="Sortie longue",
                type="long_endurance",
                duration_minutes=140,
                action="keep",
                reason=(
                    "Ta FC de repos est au-dessus de ta norme, mais tu te sens bien et le reste "
                    "est dans ta norme : garde la séance, en restant attentif à tes sensations."
                ),
            ),
        ),
        checkin=BriefingCheckIn(energy_rating=5, pain_rating=5, illness=False),
    )
    assert lines[-1].endswith("Pour Sortie longue (2 h 20) : reste en Z2 (145–153 bpm), pars lentement et mange dès la première heure.")


def test_charge_elevee_bien_encaissee_n_est_pas_de_la_fatigue():
    signals = (*NORMAL[:3], BriefingSignal("training_load", "warning", -27.0, None))
    lines = build_daily_briefing(
        signals=signals,
        data_age_days=0,
        sessions=(_session(),),
        checkin=BriefingCheckIn(energy_rating=5, pain_rating=5, illness=False),
    )
    assert lines[0].endswith(
        "récupération dans ta norme. La charge des derniers jours est élevée, c'est voulu, "
        "et ton corps l'encaisse bien."
    )
    assert "fatigue accumulée" not in " ".join(lines)


def test_charge_elevee_et_ressenti_moyen_reste_a_surveiller():
    signals = (*NORMAL[:3], BriefingSignal("training_load", "warning", -27.0, None))
    lines = build_daily_briefing(
        signals=signals,
        data_age_days=0,
        sessions=(_session(),),
        checkin=BriefingCheckIn(energy_rating=3, pain_rating=5, illness=False),
    )
    assert lines[0].endswith("à surveiller : fatigue accumulée.")


def test_nuit_basse_dans_une_semaine_normale_est_dite_clairement():
    signals = (BriefingSignal("hrv", "normal", 35.0, 43.0), *NORMAL[1:])
    [line, _] = build_daily_briefing(
        signals=signals, data_age_days=0, sessions=(_session(),), checkin=None
    )
    assert line.startswith(
        "Récupération : VFC 35 ms cette nuit (ta norme 43, moyenne de la semaine dans la norme)"
    )
    assert line.endswith("tout est dans ta norme.")
