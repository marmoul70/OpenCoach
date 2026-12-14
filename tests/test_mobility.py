"""Séances de souplesse : propositions les jours calmes, hors programme."""

from datetime import date, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.coaching.mobility import ROUTINES, suggest_mobility
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import TrainingSession
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.daily_checkin import DailyCheckIn
from opencoach.database.models.user import User
from opencoach.services.mobility import load_mobility_week, record_mobility

MONDAY = date(2026, 3, 2)
TUE, WED, THU, FRI, SAT, SUN = (MONDAY + timedelta(days=n) for n in range(1, 7))
WEEK = {
    MONDAY - timedelta(days=1): ["long_endurance"],
    TUE: ["threshold"],
    WED: ["aerobic_easy"],
    THU: ["vo2max"],
    SAT: ["strength_lower_body"],
    SUN: ["long_endurance"],
}


def _suggest(**changes):
    return suggest_mobility(**{"monday": MONDAY, "today": MONDAY, "session_types": WEEK, **changes})


def test_deux_propositions_au_plus_les_jours_sans_seance_d_abord():
    found = _suggest()
    assert [item.day for item in found] == [MONDAY, FRI]
    # Lendemain de sortie longue : la plus douce.
    assert found[0].routine == "evening"


def test_proposition_ignoree_jamais_reportee():
    assert [item.day for item in _suggest(today=TUE)] == [FRI]
    assert _suggest(today=SAT) == ()


def test_seance_faite_comptee_et_autre_seance_ensuite():
    plain = {**WEEK, MONDAY - timedelta(days=1): []}
    first, second = _suggest(session_types=plain)
    after = _suggest(session_types=plain, today=TUE, done=[MONDAY])
    assert [(item.day, item.routine) for item in after] == [(FRI, second.routine)]
    assert first.routine != second.routine
    assert _suggest(today=THU, done=[MONDAY, WED]) == ()


def test_rien_autour_d_une_course_ni_pendant_un_arret():
    assert [item.day for item in _suggest(race_dates=[SAT])] == [MONDAY, WED]
    assert _suggest(blocked=[MONDAY + timedelta(days=n) for n in range(7)]) == ()


def test_preferences():
    assert _suggest(preferences={item.name: "avoid" for item in ROUTINES}) == ()
    only = {item.name: "avoid" for item in ROUTINES if item.key != "hips"}
    assert {item.routine for item in _suggest(preferences=only)} == {"hips"}


def test_seances_courtes_et_expliquees():
    for routine in ROUTINES:
        assert 5 <= routine.minutes <= 12, routine.name
        assert all(item.how and item.avoid for item in routine.stretches)


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


def _athlete(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    return profile.id


def _add_week(db, athlete):
    for day, types in WEEK.items():
        db.add(
            TrainingSession(
                athlete_profile_id=athlete, date=day, type=types[0], sport_type="Run",
                title="Séance", description="", duration_minutes=40, intensity="easy", status="planned",
            )
        )
    db.commit()


def test_semaine_lue_en_base(db):
    athlete = _athlete(db)
    assert load_mobility_week(db, athlete, week_start=MONDAY, today=MONDAY).suggestions == ()
    _add_week(db, athlete)
    week = load_mobility_week(db, athlete, week_start=WED, today=MONDAY)
    assert [item.day for item in week.suggestions] == [MONDAY, FRI]

    record_mobility(db, athlete, routine="legs", today=MONDAY)
    record_mobility(db, athlete, routine="hips", today=MONDAY)
    week = load_mobility_week(db, athlete, week_start=MONDAY, today=MONDAY)
    assert week.done == {MONDAY: "hips"}
    assert [item.day for item in week.suggestions] == [FRI]
    with pytest.raises(ValueError):
        record_mobility(db, athlete, routine="inconnue")


def test_douleur_du_jour_pas_de_proposition(db):
    athlete = _athlete(db)
    _add_week(db, athlete)
    db.add(
        DailyCheckIn(
            athlete_profile_id=athlete, date=MONDAY, energy_rating=6, pain_wellness_rating=2,
            illness=False, unavailable=False, pain_locations=[],
        )
    )
    db.commit()
    week = load_mobility_week(db, athlete, week_start=MONDAY, today=MONDAY)
    assert MONDAY not in [item.day for item in week.suggestions]


def test_api():
    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db
    from sqlalchemy.pool import StaticPool

    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        athlete = _athlete(session)
        app = create_app()
        app.dependency_overrides[get_db] = lambda: session
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: athlete
        client = TestClient(app)
        assert client.post("/api/coach/mobility/done", json={"routine": "legs"}).status_code == 204
        assert client.post("/api/coach/mobility/done", json={"routine": "x"}).status_code == 422
        body = client.get("/api/coach/mobility").json()
        assert [item["routine"] for item in body["done"]] == ["legs"]
        assert body["routines"][0]["exercises"][0]["reps"] == "30 s par jambe"
