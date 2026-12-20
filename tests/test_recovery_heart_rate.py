"""FC de récupération : baisse en deux minutes après l'arrêt, comparée à l'habitude."""

from datetime import date, timedelta

from opencoach.coaching.recovery_heart_rate import RecoveryReading, summarize_recovery

TODAY = date(2026, 12, 20)


def _readings(usual_drop, recent_drop, *, usual=8, recent=3, start=150):
    old = [RecoveryReading(TODAY - timedelta(days=20 + 5 * i), start, start - usual_drop) for i in range(usual)]
    new = [RecoveryReading(TODAY - timedelta(days=2 * i), start, start - recent_drop) for i in range(recent)]
    return old + new


def test_trop_peu_de_releves():
    assert summarize_recovery(_readings(35, 25, recent=2), today=TODAY) is None
    assert summarize_recovery(_readings(35, 25, usual=5), today=TODAY) is None


def test_coeur_qui_redescend_moins_vite():
    summary = summarize_recovery(_readings(35, 27), today=TODAY)
    assert summary.trend == "slower"
    assert summary.message.startswith("Ton cœur redescend moins vite après l'effort ces derniers jours (27 bpm en 2 min, contre 35 d'habitude)")


def test_coeur_qui_redescend_plus_vite_ou_comme_d_habitude():
    assert summarize_recovery(_readings(30, 37), today=TODAY).trend == "faster"
    assert summarize_recovery(_readings(30, 33), today=TODAY).trend == "usual"


def test_arret_a_fc_basse_ecarte():
    assert summarize_recovery(_readings(35, 20, start=100), today=TODAY) is None


def test_conseil_pour_toi_seulement_si_fatigue():
    from opencoach.coaching.personal_advice import AthleteAdviceContext, _recovery_heart_rate_advice
    from opencoach.models import TrainingSession

    session = TrainingSession(
        id=None, date=TODAY, type="threshold", sport_type="Run", title="Seuil",
        description="", duration_minutes=55, intensity="hard",
    )
    slower = AthleteAdviceContext(recovery_heart_rate=summarize_recovery(_readings(35, 27), today=TODAY))
    usual = AthleteAdviceContext(recovery_heart_rate=summarize_recovery(_readings(30, 33), today=TODAY))
    assert _recovery_heart_rate_advice(session, slower, TODAY).title == "Après l'effort"
    assert _recovery_heart_rate_advice(session, usual, TODAY) is None
