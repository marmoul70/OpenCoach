"""Priorité du bloc : choisie une fois, gardée jusqu'à la semaine allégée."""

from datetime import date, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.coaching.weak_point import Finding, WeakPoint
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Race, WeeklyTrainingPlan
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services import training_focus

MONDAY = date(2027, 1, 4)


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def athlete(db):
    user = User(id=uuid4(), email="camille@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id, first_name="Camille")
    db.add(profile)
    db.commit()
    return profile


def _race(db, athlete, **changes):
    values = {
        "id": uuid4(), "athlete_profile_id": athlete.id, "name": "Trail des Crêtes", "race_type": "trail",
        "date": date(2027, 4, 4), "distance_km": 42, "elevation_gain_m": 1500,
        "priority": "primary", "status": "planned",
    }
    db.add(Race(**{**values, **changes}))
    db.commit()


def _week(db, athlete, start, kind="loading", focus=None):
    db.add(WeeklyTrainingPlan(
        athlete_profile_id=athlete.id, week_start=start, week_end=start + timedelta(days=6), phase="build",
        week_type=kind, phase_week_index=1, schedule_pressure="normal", training_focus=focus,
    ))
    db.commit()


def _measure(monkeypatch, *keys):
    """Point faible mesuré = première clé ; les autres sont mesurées aussi."""

    weak = WeakPoint(keys[0], tuple(Finding(key, 1.5, f"Raison {key}.") for key in keys))
    monkeypatch.setattr(training_focus, "assess", lambda *_args, **_kwargs: weak)


def _resolve(db, athlete, start=MONDAY):
    return training_focus.resolve_focus(db, athlete.id, start, today=start - timedelta(days=1))


def test_sans_course_pas_de_priorite(db, athlete, monkeypatch):
    _measure(monkeypatch, "climb")
    assert _resolve(db, athlete) is None
    _race(db, athlete, date=MONDAY + timedelta(days=12))
    assert _resolve(db, athlete) is None


def test_gardee_tout_le_bloc_puis_rechoisie(db, athlete, monkeypatch):
    _race(db, athlete)
    _week(db, athlete, MONDAY - timedelta(weeks=1), focus="climb")
    _measure(monkeypatch, "endurance", "climb")
    assert _resolve(db, athlete) == "climb"
    _week(db, athlete, MONDAY, kind="recovery", focus="climb")
    assert _resolve(db, athlete, MONDAY + timedelta(weeks=1)) == "endurance"


def test_abandonnee_si_la_course_ne_s_y_prete_plus(db, athlete, monkeypatch):
    _race(db, athlete)
    _week(db, athlete, MONDAY - timedelta(weeks=1), focus="climb")
    _measure(monkeypatch, "threshold")
    assert _resolve(db, athlete) == "threshold"


def test_semaine_deja_creee_jamais_changee(db, athlete, monkeypatch):
    _race(db, athlete)
    _week(db, athlete, MONDAY)
    _measure(monkeypatch, "climb")
    assert _resolve(db, athlete) is None


def test_course_d_entrainement_ignoree(db, athlete):
    _race(db, athlete, name="Course d'entraînement", priority="training", race_role="training", date=date(2027, 2, 14))
    _race(db, athlete)
    assert training_focus.target_race(db, athlete.id, MONDAY).name == "Trail des Crêtes"


def test_une_erreur_ne_bloque_pas_le_programme(db, athlete, monkeypatch):
    def broken(*_args, **_kwargs):
        raise ValueError("illisible")

    monkeypatch.setattr(training_focus, "resolve_focus", broken)
    assert training_focus.focus_for_planning(db, athlete.id, MONDAY) is None


def test_sans_mesure_le_dit(db, athlete):
    _race(db, athlete)
    status = training_focus.load_focus_status(db, athlete.id, today=MONDAY)
    assert (status.key, status.label, status.effect) == ("unknown", None, None)
    assert training_focus.load_block_review(db, athlete.id, today=MONDAY, focus=status) is None


def test_bilan_apres_la_semaine_allegee(db, athlete):
    for index, kind in enumerate(("loading", "loading", "recovery")):
        _week(db, athlete, MONDAY + timedelta(weeks=index), kind=kind)
    review = training_focus.load_block_review(db, athlete.id, today=MONDAY + timedelta(weeks=3), focus=None)
    assert (review.start, review.weeks, review.show_on_today) == (MONDAY, 3, True)
