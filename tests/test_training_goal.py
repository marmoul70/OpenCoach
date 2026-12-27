"""Objectif sans course : choix, semaine suivante, moteur."""

from datetime import date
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
    state = choose_goal(db, profile.id, "maintain", WEDNESDAY)
    assert (state.current, state.upcoming, state.started_on) == ("maintain", None, MONDAY)
    state = choose_goal(db, profile.id, "speed", WEDNESDAY)
    assert (state.current, state.upcoming) == ("maintain", "speed")
    assert goal_for_planning(db, profile.id, MONDAY) == "maintain"
    assert goal_for_planning(db, profile.id, date(2027, 1, 11)) == "speed"
    # Revenir à l'objectif en cours annule le changement prévu.
    state = choose_goal(db, profile.id, "maintain", WEDNESDAY)
    assert (state.current, state.upcoming) == ("maintain", None)
    assert goal_for_planning(db, profile.id, date(2027, 1, 11)) == "maintain"


def test_objectifs_pas_encore_pris_en_charge_refuses():
    db, profile = _session()
    unavailable = [key for key, info in GOALS.items() if not info.available]
    assert unavailable
    with pytest.raises(GoalError):
        choose_goal(db, profile.id, unavailable[0], WEDNESDAY)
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
    assert client.put("/api/profile/goal", json={"goal": "zero"}).status_code == 400


def test_moteur_vitesse_deux_qualites_hors_semaine_allegee():
    from opencoach.planning.stimulus.weekly_demand import _maintenance_quality_limit

    assert _maintenance_quality_limit(load_ratio=1.0) == 1
    assert _maintenance_quality_limit(load_ratio=1.0, speed_goal=True) == 2
    assert _maintenance_quality_limit(load_ratio=0.8, speed_goal=True) == 1
