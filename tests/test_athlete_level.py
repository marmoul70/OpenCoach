"""Niveau et tolérance à la fatigue : règles du moteur, proposition et enregistrement."""

from datetime import date, datetime, timedelta

import pytest

from opencoach.coaching.level_suggestion import LoadingWeek, RunWeek, suggest_level, suggest_tolerance
from opencoach.planning.athlete.level import (
    fatigue_alert,
    is_discovery,
    loading_weeks_allowed,
    maximum_hard_sessions,
    recovery_policies,
    starting_sessions,
    strength_floor,
)
from opencoach.planning.trajectory.general_development import build_general_development_trajectory
from opencoach.planning.trajectory.load_recovery_cycle import DEFAULT_RECOVERY_POLICIES
from opencoach.planning.trajectory.multi_week import TrajectoryWeekType
from opencoach.planning.weekly.training_envelope import TrainingPhase

MONDAY = date(2027, 1, 4)


def run_weeks(minutes, count=52, days=3):
    return [RunWeek(MONDAY - timedelta(weeks=count - index), minutes, days) for index in range(count)]


def loading(count, **values):
    facts = dict(done_share=1.0, checkins=5, low_days=0, mean_rating=4.5) | values
    return [LoadingWeek(week_start=MONDAY - timedelta(weeks=count - index), **facts) for index in range(count)]


# --- Règles du moteur --------------------------------------------------------


def test_une_semaine_allegee_plus_ou_moins_tot_selon_la_tolerance():
    assert [loading_weeks_allowed(3, value) for value in ("prudent", "normal", "hardened")] == [2, 3, 3]
    assert [loading_weeks_allowed(2, value) for value in ("prudent", "normal", "hardened")] == [2, 2, 3]
    assert recovery_policies("normal") is DEFAULT_RECOVERY_POLICIES
    assert recovery_policies(None) is DEFAULT_RECOVERY_POLICIES


def test_une_reprise_garde_son_rythme_meme_endurci():
    phase = TrainingPhase.RETURN_TO_TRAINING
    assert recovery_policies("hardened")[phase] == DEFAULT_RECOVERY_POLICIES[phase]


@pytest.mark.parametrize(("tolerance", "light"), [("prudent", [3, 6, 9, 12]), ("normal", [4, 8, 12]), ("hardened", [4, 8, 12])])
def test_cycle_sans_course(tolerance, light):
    weeks = build_general_development_trajectory(
        planning_date=MONDAY, baseline_load=300, baseline_duration_minutes=240, fatigue_tolerance=tolerance
    ).weeks
    assert [i for i, week in enumerate(weeks, 1) if week.week_type is TrajectoryWeekType.RECOVERY] == light


def test_alerte_de_fatigue_plus_tot_ou_plus_tard():
    prudent, normal, hardened = (fatigue_alert(value) for value in ("prudent", "normal", "hardened"))
    assert prudent.recovery_minimum > normal.recovery_minimum > hardened.recovery_minimum
    assert prudent.deep_form_factor < normal.deep_form_factor < hardened.deep_form_factor
    assert fatigue_alert(None) == normal


def test_le_niveau_donne_un_depart_puis_les_seances_decident():
    assert is_discovery(None, MONDAY)
    assert is_discovery(MONDAY - timedelta(days=41), MONDAY)
    assert not is_discovery(MONDAY - timedelta(days=42), MONDAY)
    assert [starting_sessions(level, discovery=True) for level in ("beginner", "intermediate", "advanced", "expert")] == [0, 0, 2, 3]
    assert starting_sessions("expert", discovery=False) == 0
    assert [maximum_hard_sessions(level) for level in ("beginner", "intermediate", "expert")] == [1, None, None]


def test_renfo_plancher_du_niveau_seulement_si_regulier():
    assert strength_floor("expert", discovery=True, done_sessions=0) == 3
    assert strength_floor("expert", discovery=False, done_sessions=5) == 3
    assert strength_floor("expert", discovery=False, done_sessions=1) == 1
    assert strength_floor("beginner", discovery=True, done_sessions=0) == 1


# --- Proposition de niveau ---------------------------------------------------


def test_un_debutant_regulier_passe_intermediaire():
    found = suggest_level(current="beginner", weeks=run_weeks(150), hard_sessions=0, today=MONDAY)
    assert (found.kind, found.proposed, found.raised) == ("level", "intermediate", True)
    assert "2 h 30" in found.reason


def test_monter_demande_du_temps_de_la_regularite_et_des_seances_rapides():
    weeks = run_weeks(320)
    assert suggest_level(current="intermediate", weeks=weeks, hard_sessions=5, today=MONDAY) is None
    assert suggest_level(current="intermediate", weeks=weeks, hard_sessions=6, today=MONDAY).proposed == "advanced"
    assert suggest_level(current="intermediate", weeks=run_weeks(320, days=1), hard_sessions=9, today=MONDAY) is None
    # Deux bons mois ne font pas un expert : il faut l'année.
    short = run_weeks(0, count=30, days=0) + run_weeks(500, count=22)
    assert suggest_level(current="advanced", weeks=short, hard_sessions=12, today=MONDAY) is None


def test_un_seul_cran_a_la_fois():
    assert suggest_level(current="beginner", weeks=run_weeks(600), hard_sessions=20, today=MONDAY).proposed == "intermediate"


def test_descendre_apres_trois_mois_en_dessous():
    down = suggest_level(current="advanced", weeks=run_weeks(100), hard_sessions=0, today=MONDAY)
    assert (down.proposed, down.raised) == ("intermediate", False)
    assert suggest_level(current="advanced", weeks=run_weeks(200), hard_sessions=0, today=MONDAY) is None
    stopped = suggest_level(current="intermediate", weeks=run_weeks(0, days=0), hard_sessions=0, today=MONDAY)
    assert "peu couru" in stopped.reason


def test_rien_juste_apres_un_changement():
    weeks = run_weeks(320)
    args = dict(current="intermediate", weeks=weeks, hard_sessions=9, today=MONDAY)
    assert suggest_level(**args, set_on=MONDAY - timedelta(days=30)) is None
    assert suggest_level(**args, set_on=MONDAY - timedelta(days=60)) is not None


# --- Proposition de tolérance ------------------------------------------------


def test_semaines_encaissees_ou_difficiles():
    assert suggest_tolerance(current="normal", level="intermediate", weeks=loading(6)).proposed == "hardened"
    assert suggest_tolerance(current="normal", level="intermediate", weeks=loading(5)) is None
    assert suggest_tolerance(current="normal", level="beginner", weeks=loading(6)) is None
    assert suggest_tolerance(current="prudent", level="beginner", weeks=loading(6)).proposed == "normal"
    mixed = loading(3) + loading(3, low_days=2)
    assert suggest_tolerance(current="normal", level="expert", weeks=mixed).proposed == "prudent"
    assert suggest_tolerance(current="prudent", level="expert", weeks=mixed) is None


def test_sans_ressenti_ni_mesure_rien_n_est_deduit():
    silent = loading(6, checkins=0, mean_rating=None)
    assert suggest_tolerance(current="normal", level="advanced", weeks=silent) is None
    measured = loading(6, checkins=0, mean_rating=None, hrv_ratio=1.0, resting_hr_delta=0.0)
    assert suggest_tolerance(current="normal", level="advanced", weeks=measured).proposed == "hardened"
    low = loading(6, hrv_ratio=0.85)
    assert suggest_tolerance(current="normal", level="advanced", weeks=low) is None


def test_seules_les_semaines_vecues_avec_ce_reglage_comptent():
    assert suggest_tolerance(current="normal", level="advanced", weeks=loading(8), set_on=MONDAY - timedelta(weeks=3)) is None


# --- Base et API --------------------------------------------------------------


@pytest.fixture
def database():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    import opencoach.database.models  # noqa: F401
    from opencoach.database.base import Base

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as db:
        yield db


def athlete(db, **values):
    from opencoach.database.models import AthleteProfile, User

    user = User(email="athlete@example.test", username="athlete", active=True)
    db.add(user)
    db.flush()
    profile = AthleteProfile(user_id=user.id, first_name="Camille", last_name="Martin", **values)
    db.add(profile)
    db.flush()
    return profile


def add_plan(db, profile, week_start, week_type="loading"):
    from opencoach.database.models import WeeklyTrainingPlan

    db.add(WeeklyTrainingPlan(
        athlete_profile_id=profile.id, week_start=week_start, week_end=week_start + timedelta(days=6), phase="base",
        week_type=week_type, phase_week_index=1, schedule_pressure="normal", athlete_schedule_constrained=False,
    ))


def test_proposition_lue_en_base_puis_validee(database):
    from opencoach.database.models import Activity
    from opencoach.services.level_suggestion import apply_level_suggestion, load_level_suggestion

    profile = athlete(database, experience="beginner")
    add_plan(database, profile, MONDAY - timedelta(weeks=8))
    for week in range(1, 9):
        for offset in (1, 3, 6):
            day = MONDAY - timedelta(weeks=week) + timedelta(days=offset)
            database.add(Activity(
                athlete_profile_id=profile.id, provider="coros", provider_activity_id=f"{week}-{offset}", name="Sortie",
                sport_type="Course extérieure", start_at=datetime.combine(day, datetime.min.time()) + timedelta(hours=9),
                moving_time_seconds=3000, elapsed_time_seconds=3000, distance_m=8000,
            ))
    database.commit()

    found = load_level_suggestion(database, profile.id, today=MONDAY)
    assert found.proposed == "intermediate"
    assert not apply_level_suggestion(database, profile.id, kind="level", proposed="expert", today=MONDAY)
    assert apply_level_suggestion(database, profile.id, kind="level", proposed="intermediate", today=MONDAY)
    assert (profile.experience, profile.experience_set_on) == ("intermediate", MONDAY)
    assert load_level_suggestion(database, profile.id, today=MONDAY) is None


def test_un_nouvel_athlete_n_a_pas_de_proposition(database):
    from opencoach.services.level_suggestion import load_level_suggestion

    profile = athlete(database, experience="expert")
    add_plan(database, profile, MONDAY - timedelta(weeks=2))
    database.commit()
    assert load_level_suggestion(database, profile.id, today=MONDAY) is None
    assert profile.fatigue_tolerance == "normal"


def test_expert_debute_la_ou_il_en_est(database):
    from opencoach.services.session_preferences import load_variant_preferences

    profile = athlete(database, experience="expert")
    database.commit()
    preferences = load_variant_preferences(database, profile.id)
    assert preferences.starting_sessions == 3
    assert preferences.strength.level == 3
