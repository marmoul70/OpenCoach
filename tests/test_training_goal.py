"""Objectif sans course : choix, semaine suivante, moteur."""

from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Race
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.planning.training_goal import GOALS, goal_for_week, progress, start_of_new_goal
from opencoach.services.training_goal import GoalError, choose_goal, goal_for_planning, goal_state

import pytest

MONDAY = date(2027, 1, 4)
WEDNESDAY = date(2027, 1, 6)


def _session():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    session = Session(engine)
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    session.add(profile)
    session.commit()
    return session, profile


def test_premier_choix_tout_de_suite_changement_la_semaine_suivante():
    assert start_of_new_goal(WEDNESDAY, had_goal=False) == MONDAY
    assert start_of_new_goal(WEDNESDAY, had_goal=True) == date(2027, 1, 11)
    assert goal_for_week("speed", "maintain", date(2027, 1, 11), MONDAY) == "maintain"
    assert goal_for_week("speed", "maintain", date(2027, 1, 11), date(2027, 1, 11)) == "speed"
    assert goal_for_week(None, None, None, MONDAY) is None


def test_progression_du_bloc():
    assert progress("speed", MONDAY, WEDNESDAY).week == 1
    third = progress("speed", MONDAY, date(2027, 1, 20))
    assert (third.week, third.weeks, third.finished) == (3, 8, False)
    done = progress("speed", MONDAY, date(2027, 3, 3))
    assert done.finished and done.week == 8
    assert progress("maintain", MONDAY, date(2028, 1, 3)).finished is False
    assert progress("speed", date(2027, 1, 11), WEDNESDAY) is None


def test_choix_puis_changement_vaut_lundi_prochain():
    db, profile = _session()
    state, _ = choose_goal(db, profile.id, "maintain", WEDNESDAY)
    assert (state.current, state.upcoming, state.started_on) == ("maintain", None, MONDAY)
    state, _ = choose_goal(db, profile.id, "speed", WEDNESDAY)
    assert (state.current, state.upcoming) == ("maintain", "speed")
    assert goal_for_planning(db, profile.id, MONDAY) == "maintain"
    assert goal_for_planning(db, profile.id, date(2027, 1, 11)) == "speed"
    # Revenir à l'objectif en cours annule le changement prévu.
    state, _ = choose_goal(db, profile.id, "maintain", WEDNESDAY)
    assert (state.current, state.upcoming) == ("maintain", None)
    assert goal_for_planning(db, profile.id, date(2027, 1, 11)) == "maintain"


def test_objectif_inconnu_refuse():
    db, profile = _session()
    assert all(info.available for info in GOALS.values())
    with pytest.raises(GoalError):
        choose_goal(db, profile.id, "inconnu", WEDNESDAY)


def test_course_principale_signalee():
    db, profile = _session()
    db.add(Race(id=uuid4(), athlete_profile_id=profile.id, date=date(2027, 3, 1), name="Course A", race_type="road",
                priority="primary", distance_km=10, status="planned"))
    db.commit()
    assert goal_state(db, profile.id, WEDNESDAY).primary_race.name == "Course A"


def test_route():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    db, profile = _session()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)
    empty = client.get("/api/profile/goal").json()
    assert empty["goal"] is None and len(empty["options"]) == len(GOALS)
    saved = client.put("/api/profile/goal", json={"goal": "speed"}).json()
    assert saved["goal"] == "speed" and saved["label"] == "Gagner en vitesse" and saved["weeks"] == 8 and saved["week"] == 1
    assert client.put("/api/profile/goal", json={"goal": "inconnu"}).status_code == 400


def test_moteur_vitesse_deux_qualites_hors_semaine_allegee():
    from opencoach.planning.stimulus.weekly_demand import _maintenance_quality_limit

    assert _maintenance_quality_limit(load_ratio=1.0) == 1
    assert _maintenance_quality_limit(load_ratio=1.0, speed_goal=True) == 2
    assert _maintenance_quality_limit(load_ratio=0.8, speed_goal=True) == 1


def _race(db, profile, **extra):
    values = dict(id=uuid4(), athlete_profile_id=profile.id, date=date(2027, 3, 1), name="Course A", race_type="road",
                  priority="primary", distance_km=10, status="planned")
    values.update(extra)
    db.add(Race(**values))
    db.commit()


def test_cinq_km_cree_un_chrono_prepare_comme_une_course():
    db, profile = _session()
    state, created = choose_goal(db, profile.id, "race_5k", WEDNESDAY)
    # Premier objectif : le bloc commence ce lundi, chrono le dimanche de la 8e semaine.
    assert created.date == date(2027, 2, 28) and created.priority == "primary"
    assert (created.race_role, created.distance_km, created.name) == ("time_trial", 5.0, "Chrono 5 km")
    assert state.time_trial.id == created.id and state.progress.weeks == 8 and state.progress.week == 1
    # Le chrono est la course principale, mais l'objectif reste affiché.
    assert state.primary_race.race_role == "time_trial"
    # Re-choisir le même objectif ne crée pas un second chrono.
    _, again = choose_goal(db, profile.id, "race_5k", WEDNESDAY)
    assert again is None
    # Changer d'objectif retire le chrono prévu.
    state, _ = choose_goal(db, profile.id, "speed", WEDNESDAY)
    assert state.time_trial is None and db.query(Race).count() == 0


def test_date_du_chrono_choisie_et_bornee():
    db, profile = _session()
    _, created = choose_goal(db, profile.id, "race_10k", WEDNESDAY, trial_date=date(2027, 3, 14))
    assert created.date == date(2027, 3, 14)
    state = goal_state(db, profile.id, WEDNESDAY)
    assert state.progress.weeks == 10
    with pytest.raises(GoalError):
        choose_goal(db, profile.id, "race_5k", WEDNESDAY, trial_date=date(2027, 1, 10))


def test_une_vraie_course_principale_passe_devant_le_chrono():
    db, profile = _session()
    _race(db, profile)
    with pytest.raises(GoalError):
        choose_goal(db, profile.id, "race_5k", WEDNESDAY)


def test_chrono_supprime_signale():
    db, profile = _session()
    _, created = choose_goal(db, profile.id, "race_5k", WEDNESDAY)
    db.delete(created)
    db.commit()
    state = goal_state(db, profile.id, WEDNESDAY)
    assert state.time_trial_missing
    _, again = choose_goal(db, profile.id, "race_5k", WEDNESDAY)
    assert again is not None


def test_vma_du_chrono_proposee_puis_appliquee_au_toucher():
    from opencoach.database.models import PhysiologicalMeasurement
    from opencoach.services.training_goal import apply_chrono_vma, chrono_result

    db, profile = _session()
    profile.vma = 14.0
    _, trial = choose_goal(db, profile.id, "race_5k", WEDNESDAY)
    trial.status, trial.actual_time_minutes = "completed", 22
    db.commit()
    after = date(2027, 3, 1)
    result = chrono_result(db, profile.id, goal_state(db, profile.id, after).time_trial)
    assert result.vma and result.vma > 14.0 and not result.applied and profile.vma == 14.0
    assert goal_state(db, profile.id, after).progress.finished
    applied = apply_chrono_vma(db, profile.id, after)
    assert applied.applied and profile.vma == result.vma
    assert db.query(PhysiologicalMeasurement).filter_by(metric="vma", source="field_test").count() == 1
    with pytest.raises(GoalError):
        apply_chrono_vma(db, profile.id, after)


def test_route_chrono_refait_la_semaine_seulement_s_il_commence_maintenant(monkeypatch):
    from opencoach.api import training_goal as route
    from opencoach.api.app import create_app
    from opencoach.api.coaching.dependencies import get_current_week_planning_service
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    calls = []

    class FakePlanning:
        def refresh(self, **kwargs):
            calls.append(kwargs)

    db, profile = _session()
    monkeypatch.setattr(route, "paris_today", lambda: WEDNESDAY)
    monkeypatch.setattr("opencoach.api.races.date", type("D", (), {"today": staticmethod(lambda: WEDNESDAY)}))
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    app.dependency_overrides[get_current_week_planning_service] = lambda: FakePlanning()
    client = TestClient(app)
    first = client.put("/api/profile/goal", json={"goal": "race_5k"}).json()
    assert first["time_trial"]["name"] == "Chrono 5 km" and first["primary_race"]["time_trial"] is True
    assert len(calls) == 1
    # Changement : vaut lundi prochain, la semaine en cours ne bouge pas.
    second = client.put("/api/profile/goal", json={"goal": "race_10k"}).json()
    assert second["upcoming"] == "race_10k" and second["time_trial"]["distance_km"] == 10
    assert len(calls) == 1


def test_demi_cooper_propose_en_fin_de_bloc_vitesse():
    from datetime import timedelta

    from opencoach.coaching.field_test_suggestion import GoalTest, PlannedDay, PlannedWeek, suggest_test

    week_start = date(2027, 2, 15)  # 7e semaine d'un bloc commencé le 4 janvier
    days = tuple(
        PlannedDay(day=week_start + timedelta(days=offset), loads=("easy",) if offset == 2 else (), easy_session_id="s3" if offset == 2 else None)
        for offset in range(7)
    )
    # Semaine de charge (pas allégée) : la règle habituelle ne proposerait rien.
    weeks = (PlannedWeek(week_start=week_start, week_type="load", phase="base", days=days),)
    goal = GoalTest(block_start=date(2027, 1, 4), window_start=week_start, goal_label="Gagner en vitesse")
    recent = date(2027, 1, 10)
    assert suggest_test(today=week_start, weeks=weeks, last_vma_test=recent, last_threshold_test=None) is None
    found = suggest_test(today=week_start, weeks=weeks, last_vma_test=None, last_threshold_test=None, goal_test=goal)
    assert found.test == "half_cooper" and found.day == date(2027, 2, 17) and found.replaces_session_id == "s3"
    assert "Gagner en vitesse" in found.why
    # Avant la fenêtre ou demi-Cooper déjà fait dans le bloc : rien de plus.
    early = GoalTest(block_start=date(2027, 1, 4), window_start=date(2027, 2, 22), goal_label="Gagner en vitesse")
    assert suggest_test(today=week_start, weeks=weeks, last_vma_test=recent, last_threshold_test=None, goal_test=early) is None
    done = suggest_test(today=week_start, weeks=weeks, last_vma_test=date(2027, 2, 1), last_threshold_test=None, goal_test=goal)
    assert done is None


def test_chrono_reprogramme_tard_jamais_dans_le_passe():
    db, profile = _session()
    _, created = choose_goal(db, profile.id, "race_5k", WEDNESDAY)
    db.delete(created)
    db.commit()
    late = date(2027, 2, 24)
    _, again = choose_goal(db, profile.id, "race_5k", late)
    assert again.date >= date(2027, 3, 17) and again.date.weekday() == 6


def test_reprise_rien_de_dur_et_volume_qui_monte():
    from opencoach.planning.training_goal import gentle_foundation, gentle_volume_factor, restart_easy_max_minutes

    assert gentle_foundation("restart", 6) and gentle_foundation("zero", 1)
    assert gentle_foundation("fitness", 4) and not gentle_foundation("fitness", 5)
    assert not gentle_foundation("maintain", 1) and not gentle_foundation(None, None)
    assert gentle_volume_factor("restart", 1) == 0.5 and gentle_volume_factor("restart", 6) is None
    assert gentle_volume_factor("fitness", 9) is None and gentle_volume_factor("speed", 1) is None
    assert restart_easy_max_minutes(1) == 25 and restart_easy_max_minutes(12) == 50


def test_marche_course_progresse_jusqu_a_30_minutes_continues():
    from opencoach.planning.sessions import run_walk

    first, last = run_walk.step_for(1), run_walk.step_for(8)
    assert (first.repetitions, first.run_minutes, first.walk_minutes) == (8, 1, 2)
    assert last.continuous and last.minutes == 30 and run_walk.step_for(20) == last
    structure = run_walk.work_structure(first)
    assert structure.intervals[0].recovery_duration == 2 and structure.planned_minutes == 22
    assert "8 × (1 min de course + 2 min de marche)" in structure.description
    assert run_walk.work_structure(last).continuous_minutes == 30


def test_semaine_du_bloc_pour_le_moteur():
    from opencoach.services.training_goal import goal_week_for_planning

    db, profile = _session()
    assert goal_week_for_planning(db, profile.id, MONDAY) is None
    choose_goal(db, profile.id, "zero", WEDNESDAY)
    assert goal_week_for_planning(db, profile.id, MONDAY) == 1
    # Aucune sortie : la semaine 1 est refaite, jamais sautée.
    assert goal_week_for_planning(db, profile.id, date(2027, 2, 22)) == 1
    from datetime import datetime

    from opencoach.database.models import Activity

    def run(day, sport="Run"):
        db.add(Activity(
            id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(uuid4()),
            name="Sortie", sport_type=sport, start_at=datetime.combine(day, datetime.min.time()).replace(hour=8),
            moving_time_seconds=1500,
        ))

    for week in range(3):  # semaines 1 à 3 : deux jours de course
        run(MONDAY + timedelta(days=7 * week))
        run(MONDAY + timedelta(days=7 * week + 3))
    run(MONDAY + timedelta(days=21))  # semaine 4 : un seul jour
    run(MONDAY + timedelta(days=24), "Vélo")
    db.commit()
    assert goal_week_for_planning(db, profile.id, date(2027, 2, 22)) == 4


def test_aucun_test_propose_pendant_une_reprise():
    from opencoach.services.field_test_suggestion import _gentle_block

    db, profile = _session()
    choose_goal(db, profile.id, "restart", WEDNESDAY)
    assert _gentle_block(db, profile.id, WEDNESDAY)
    assert not _gentle_block(db, profile.id, date(2027, 3, 1))  # bloc de 6 semaines fini


def test_marche_course_sur_la_montre_course_guidee_marche_libre():
    from opencoach.integrations.coros.workout_mapper import map_training_session_to_coros
    from opencoach.integrations.intervals.workout_mapper import map_training_session_to_intervals
    from opencoach.models import TrainingSession

    hr = {"targets": [{"reference": "heart_rate", "minimum": 120, "maximum": 150, "unit": "bpm", "label": "FC"}], "guidance": []}
    walk = {"targets": [{"reference": "rpe", "minimum": 1, "maximum": 2, "unit": "RPE", "label": "Marche active"}], "guidance": []}
    session = TrainingSession(
        id=uuid4(), date=date(2027, 1, 13), title="Marche-course", description="Objectif.", status="planned",
        type="aerobic_easy", sport_type="running", duration_minutes=22,
        prescription={
            "version": 2, "intensity": hr, "recovery_intensity": walk,
            "work_structure": {"type": "intervals", "intervals": [
                {"repetitions": 8, "work_duration": 1, "work_unit": "minutes", "recovery_duration": 2, "recovery_unit": "minutes"},
            ]},
            "blocks": [{"name": "Marche-course", "phase": "main", "duration_minutes": 22, "description": "8 × (1 min + 2 min).", "intensity": hr}],
        },
    )
    sections = map_training_session_to_coros(session).course["sections"]
    group = next(section for section in sections if section.get("intervalGroup"))
    run, rest = group["sets"]
    assert run["targetValue"] == 60 and run["intensityType"] == 1
    assert rest["targetValue"] == 120 and "intensityType" not in rest
    description = map_training_session_to_intervals(session).description
    assert "8x" in description.replace(" ", "")


def test_objectif_d_avant_jusqu_au_lundi_lu_comme_bloc_avance():
    from opencoach.planning.training_goal import gentle_volume_factor
    from opencoach.services.training_goal import FINISHED_BLOCK_WEEK, goal_for_planning, goal_week_for_planning

    db, profile = _session()
    choose_goal(db, profile.id, "restart", date(2026, 12, 2))  # premier choix : tout de suite
    choose_goal(db, profile.id, "maintain", WEDNESDAY)  # vaut lundi prochain
    assert goal_for_planning(db, profile.id, MONDAY) == "restart"
    assert goal_week_for_planning(db, profile.id, MONDAY) == FINISHED_BLOCK_WEEK
    assert gentle_volume_factor("restart", FINISHED_BLOCK_WEEK) is None
    assert goal_week_for_planning(db, profile.id, date(2027, 1, 11)) == 1


def test_pas_d_autre_forme_pour_une_marche_course():
    from opencoach.planning.sessions import run_walk

    structure = {"type": "intervals", "stimulus": "aerobic_easy"}
    assert run_walk.is_run_walk({"work_structure": structure})
    assert not run_walk.is_run_walk({"work_structure": {"type": "intervals", "stimulus": "threshold"}})
    assert not run_walk.is_run_walk({"work_structure": {"type": "continuous", "stimulus": "aerobic_easy"}})
    assert not run_walk.is_run_walk(None)
