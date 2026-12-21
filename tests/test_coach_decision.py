"""Conseil du jour : garder la séance ou alerter, jamais la réécrire."""

from datetime import date

import pytest

from opencoach.coaching import decide_training_session
from opencoach.config import load_threshold_settings
from opencoach.models import TrainingSession
from opencoach.readiness import DailyReadiness
from opencoach.training import RecentLoadAssessment, RecentLoadSignal


def decide(score, *signals, type_="intervals", prescription=None):
    return decide_training_session(
        session=TrainingSession(
            id=None, date=date(2026, 8, 18), type=type_, sport_type="Run", title="Fractionné",
            description="", duration_minutes=60, intensity="high",
            prescription=prescription,
        ),
        readiness=DailyReadiness(
            score=score, level="moderate", signals=(), warning_count=0, critical_count=0,
            training_constraints=("avoid_high_intensity", "prefer_recovery_or_rest"),
            fitness_ctl=40.0, fatigue_atl=35.0, training_balance=5.0,
        ),
        thresholds=load_threshold_settings().coach_decision,
        recent_load=RecentLoadAssessment(signals=signals) if signals else None,
    )


@pytest.mark.parametrize(
    ("score", "action"),
    [(90.0, "keep"), (70.0, "keep"), (69.0, "caution"), (40.0, "caution"), (5.0, "caution")],
)
def test_le_score_garde_ou_alerte(score, action):
    assert decide(score).action == action


def test_surcharge_repetee_alerte_avec_sa_raison():
    warning = RecentLoadSignal(kind="recent_overload", level="warning", reason="Hier, un peu trop.")
    critical = RecentLoadSignal(kind="repeated_overload", level="critical", reason="Trop, plusieurs jours.")

    assert decide(90.0, warning).action == "keep"
    decision = decide(90.0, warning, critical)
    assert (decision.action, decision.reason) == ("caution", "Trop, plusieurs jours.")


def test_jour_de_repos_jamais_en_alerte():
    assert decide(5.0, type_="rest").action == "keep"


def test_seance_deja_choisie_par_l_athlete_sans_seconde_alerte():
    assert decide(40.0, prescription={"athlete_move": "2026-08-19"}).action == "keep"
    # Une séance repoussée à aujourd'hui reste surveillée.
    assert decide(40.0, prescription={"athlete_move": "2026-08-15"}).action == "caution"


def test_l_alerte_nomme_la_mesure_en_cause():
    """Une seule mesure hors norme : le coach la nomme, sans parler de récupération basse."""
    from opencoach.readiness import ReadinessSignal

    signals = (
        ReadinessSignal(metric="coros_recovery", level="normal", reason="", current_value=100.0),
        ReadinessSignal(metric="hrv", level="normal", reason=""),
        ReadinessSignal(metric="resting_hr", level="critical", reason="", current_value=61.0),
    )
    decision = decide_training_session(
        session=TrainingSession(
            id=None, date=date(2026, 12, 20), type="long_endurance", sport_type="Run",
            title="Sortie longue", description="", duration_minutes=140, intensity="easy",
        ),
        readiness=DailyReadiness(
            score=60.0, level="moderate", signals=signals, warning_count=0, critical_count=1,
            training_constraints=(), fitness_ctl=40.0, fatigue_atl=37.0, training_balance=3.0,
        ),
        thresholds=load_threshold_settings().coach_decision,
    )
    assert decision.action == "caution"
    assert decision.reason == "À surveiller : ta FC de repos est au-dessus de ta norme."


def _readiness_lone_resting_hr(recovery=100.0):
    from opencoach.readiness import ReadinessSignal

    signals = (
        ReadinessSignal(metric="coros_recovery", level="normal", reason="", current_value=recovery),
        ReadinessSignal(metric="hrv", level="normal", reason=""),
        ReadinessSignal(metric="resting_hr", level="critical", reason="", current_value=61.0),
    )
    return DailyReadiness(
        score=60.0, level="moderate", signals=signals, warning_count=0, critical_count=1,
        training_constraints=(), fitness_ctl=40.0, fatigue_atl=37.0, training_balance=3.0,
    )


def _decide_with(readiness, checkin):
    return decide_training_session(
        session=TrainingSession(
            id=None, date=date(2026, 12, 20), type="long_endurance", sport_type="Run",
            title="Sortie longue", description="", duration_minutes=140, intensity="easy",
        ),
        readiness=readiness,
        thresholds=load_threshold_settings().coach_decision,
        checkin=checkin,
    )


def test_le_ressenti_compte_face_a_une_seule_mesure():
    from opencoach.coaching.daily_checkin import AthleteDailyCheckIn

    good = AthleteDailyCheckIn(date=date(2026, 12, 20), energy_rating=5, pain_wellness_rating=5)
    decision = _decide_with(_readiness_lone_resting_hr(), good)
    assert decision.action == "keep"
    assert decision.reason.startswith("Ta FC de repos est au-dessus de ta norme, mais tu te sens bien")


def test_le_ressenti_ne_suffit_pas_si_la_recuperation_est_basse_ou_le_ressenti_moyen():
    from opencoach.coaching.daily_checkin import AthleteDailyCheckIn

    good = AthleteDailyCheckIn(date=date(2026, 12, 20), energy_rating=5, pain_wellness_rating=5)
    middling = AthleteDailyCheckIn(date=date(2026, 12, 20), energy_rating=3, pain_wellness_rating=5)
    assert _decide_with(_readiness_lone_resting_hr(recovery=60.0), good).action == "caution"
    assert _decide_with(_readiness_lone_resting_hr(), middling).action == "caution"
    assert _decide_with(_readiness_lone_resting_hr(), None).action == "caution"


def _easy(score, *signals):
    from opencoach.readiness import ReadinessSignal  # noqa: F401

    return decide_training_session(
        session=TrainingSession(
            id=None, date=date(2026, 12, 22), type="aerobic_easy", sport_type="Run",
            title="Endurance facile", description="", duration_minutes=50, intensity="easy",
        ),
        readiness=DailyReadiness(
            score=score, level="moderate", signals=signals, warning_count=len(signals),
            critical_count=0, training_constraints=(), fitness_ctl=40.0, fatigue_atl=55.0,
            training_balance=-15.0,
        ),
        thresholds=load_threshold_settings().coach_decision,
    )


def test_seance_facile_gardee_quand_la_forme_est_moyenne():
    from opencoach.readiness import ReadinessSignal

    decision = _easy(
        60.0,
        ReadinessSignal(metric="hrv", level="warning", reason=""),
        ReadinessSignal(metric="training_load", level="warning", reason=""),
    )
    assert decision.action == "keep"
    assert "séance facile" in decision.reason
    assert decision.reason.startswith("Ta VFC est sous ta norme")


def test_seance_facile_surveillee_si_l_athlete_signale_quelque_chose_ou_forme_basse():
    from opencoach.readiness import ReadinessSignal

    assert _easy(60.0, ReadinessSignal(metric="pain", level="warning", reason="")).action == "caution"
    assert _easy(40.0, ReadinessSignal(metric="hrv", level="critical", reason="")).action == "caution"
