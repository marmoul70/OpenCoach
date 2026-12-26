"""Générateur de séances de renforcement : durée, matériel, zones, gênes, variété."""

from __future__ import annotations

from itertools import product

from opencoach.planning.sessions.exercises.catalog import CATALOG
from opencoach.planning.sessions.exercises.generator import (
    GOALS,
    ZONES,
    GenerationRequest,
    alternatives,
    clean_request,
    generate_session,
    sore_joints_from_areas,
)
from opencoach.planning.sessions.prescription.strength import parse_strength_exercises, describe_strength_exercises, strength_minutes

_CORE = {"core_front", "core_side", "core_back"}


def _patterns(session):
    return [CATALOG[item.name].pattern for item in session.exercises]


def test_toute_demande_donne_une_seance_qui_tient_dans_le_temps():
    zone_sets = [("full",), ("legs",), ("upper",), ("core",), ("legs", "core"), ("upper", "core"), ("legs", "upper")]
    for zones, goal, level, minutes, gear in product(zone_sets, GOALS, (1, 2, 3), (20, 30, 45, 60), (frozenset(), frozenset({"gym"}))):
        session = generate_session(GenerationRequest(minutes=minutes, zones=zones, goal=goal, level=level, equipment=gear))
        names = [item.name for item in session.exercises]
        assert len(names) >= 3, (zones, goal, level, minutes)
        assert len(names) == len(set(names))
        assert strength_minutes(session.exercises) <= minutes + 0.5, (zones, goal, level, minutes, session.minutes)
        for name in names:
            exercise = CATALOG[name]
            assert exercise.level <= level
            assert exercise.available_with(gear)


def test_les_zones_sont_respectees_et_le_gainage_arrive_a_la_fin():
    legs = generate_session(GenerationRequest(minutes=40, zones=("legs",)))
    assert set(_patterns(legs)) <= {"squat", "lunge", "hinge", "glute", "calf", "plyo"}
    upper = generate_session(GenerationRequest(minutes=40, zones=("upper",), equipment=frozenset({"dumbbell"})))
    assert set(_patterns(upper)) <= {"push", "pull", "shoulder", "arms"}
    mixed = generate_session(GenerationRequest(minutes=40, zones=("legs", "core")))
    patterns = _patterns(mixed)
    assert any(pattern in _CORE for pattern in patterns)
    first_core = next(index for index, pattern in enumerate(patterns) if pattern in _CORE)
    assert all(pattern in _CORE for pattern in patterns[first_core:])


def test_sans_materiel_rien_qui_demande_du_materiel():
    session = generate_session(GenerationRequest(minutes=60, zones=("full",), goal="strength", level=3))
    # Rien que du poids du corps, ou une charge maison écrite dans la dose (pack d'eau, sac à dos).
    assert all(not CATALOG[item.name].equipment or "avec " in item.reps for item in session.exercises)
    assert all("home" in CATALOG[item.name].equipment for item in session.exercises if CATALOG[item.name].equipment)


def test_a_eviter_et_genes_respectes():
    first = generate_session(GenerationRequest(minutes=40, zones=("legs",)))
    avoided = frozenset(item.name for item in first.exercises)
    second = generate_session(GenerationRequest(minutes=40, zones=("legs",), avoided=avoided))
    assert not avoided & {item.name for item in second.exercises}
    sore = generate_session(GenerationRequest(minutes=40, zones=("legs",), sore_joints=sore_joints_from_areas(["knee"])))
    assert all("knee" not in CATALOG[item.name].joints for item in sore.exercises)
    assert sore_joints_from_areas(["achilles", "lower_back", "head"]) == {"ankle", "back"}


def test_autre_version_change_la_seance_et_meme_demande_meme_seance():
    request = GenerationRequest(minutes=40, zones=("full",))
    first = generate_session(request)
    assert generate_session(request).exercises == first.exercises
    other = generate_session(GenerationRequest(minutes=40, zones=("full",), seed=1, recent=frozenset(i.name for i in first.exercises)))
    common = {item.name for item in first.exercises} & {item.name for item in other.exercises}
    assert len(common) <= len(first.exercises) // 2


def test_doses_selon_objectif():
    strength = generate_session(GenerationRequest(minutes=60, zones=("legs",), goal="strength", equipment=frozenset({"gym"})))
    assert all(item.sets >= 2 for item in strength.exercises)
    endurance = generate_session(GenerationRequest(minutes=40, zones=("upper",), goal="endurance", equipment=frozenset({"gym"})))
    assert any(item.reps.startswith("15") for item in endurance.exercises)
    power = generate_session(GenerationRequest(minutes=30, zones=("legs",), goal="power", level=3))
    assert any("plyometric" in CATALOG[item.name].tags for item in power.exercises)
    beginner = generate_session(GenerationRequest(minutes=40, zones=("legs",), goal="power", level=1))
    assert all(CATALOG[item.name].pattern != "plyo" for item in beginner.exercises)


def test_la_seance_se_relit_comme_une_seance_du_plan():
    session = generate_session(GenerationRequest(minutes=40))
    assert parse_strength_exercises(describe_strength_exercises(session.exercises)) == session.exercises


def test_remplacer_propose_le_meme_mouvement():
    request = GenerationRequest(minutes=40, equipment=frozenset({"gym"}))
    found = alternatives("Pompes", request, {"Pompes"})
    assert 1 <= len(found) <= 3
    assert all(CATALOG[item.name].pattern == "push" and item.name != "Pompes" for item in found)
    assert alternatives("Inconnu", request, set()) == []


def test_demande_bornee():
    request = clean_request(GenerationRequest(minutes=500, zones=("full", "legs", "x"), goal="?", level=9))
    assert request.minutes == 75 and request.zones == ("full",) and request.goal == "runner" and request.level == 3
    assert set(ZONES) == {"full", "legs", "upper", "core"}


def test_routes_generer_remplacer_programmer():
    from datetime import datetime, timedelta
    from uuid import uuid4
    from zoneinfo import ZoneInfo

    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteGear, AthleteProfile, DailyCheckIn, User
    from opencoach.database.models import TrainingSession as TrainingSessionRow
    from opencoach.database.session import get_db

    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        # Le matériel de renfo vient du Matériel (objets en service).
        db.add(AthleteGear(athlete_profile_id=profile.id, category="dumbbell", name="Haltères"))
        db.add(AthleteGear(athlete_profile_id=profile.id, category="kettlebell", name="Kettlebell", active=False))
        db.add(DailyCheckIn(
            athlete_profile_id=profile.id, date=today, energy_rating=4, pain_wellness_rating=3,
            illness=False, unavailable=False, pain_locations=[{"area": "knee", "side": "left"}],
        ))
        db.commit()
        profile_id = profile.id

    def _db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    try:
        http = TestClient(app)
        response = http.post("/api/coach/strength/generate", json={"minutes": 40, "zones": ["legs", "core"]})
        assert response.status_code == 200
        session = response.json()
        assert session["spared_joints"] == ["knee"] and session["equipment"] == ["dumbbell"]
        assert all("knee" not in CATALOG[item["name"]].joints for item in session["exercises"])
        assert session["exercises"][0]["how"] and session["warmup"]

        names = [item["name"] for item in session["exercises"]]
        found = http.post("/api/coach/strength/alternatives", json={"minutes": 40, "zones": ["legs", "core"], "name": names[0], "session": names}).json()
        assert all(item["name"] not in names for item in found["alternatives"])

        assert http.post("/api/coach/strength/schedule", json={"date": (today - timedelta(days=1)).isoformat(), "title": "x", "exercises": session["exercises"]}).status_code == 422
        assert http.post("/api/coach/strength/schedule", json={"date": today.isoformat(), "title": "x", "exercises": [{"name": "Inconnu", "sets": 3, "reps": "10"}]}).status_code == 422
        created = http.post("/api/coach/strength/schedule", json={"date": today.isoformat(), "title": session["title"], "exercises": session["exercises"]})
        assert created.status_code == 201
        with Session(engine) as db:
            row = db.query(TrainingSessionRow).one()
            assert str(row.id) == created.json()["id"]
            assert row.type == "strength" and row.planning_key is None
            assert len(parse_strength_exercises(row.prescription["work_structure"]["description"])) == len(names)
        guidance = http.get(f"/api/training-sessions/{created.json()['id']}/guidance")
        assert guidance.status_code == 200, guidance.text
        assert [item["name"] for item in guidance.json()["exercises"]] == names
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
