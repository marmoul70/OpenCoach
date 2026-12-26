"""Catalogue des exercices : complet, cohérent, et matériel du profil."""

from __future__ import annotations

from opencoach.coaching.gym_sessions import GYM_SESSIONS
from opencoach.coaching.hiit_sessions import HIIT_SESSIONS
from opencoach.planning.sessions.exercises.catalog import (
    CATALOG,
    EQUIPMENT,
    EXERCISES,
    JOINTS,
    MUSCLES,
    PATTERNS,
    TAGS,
    owned_equipment,
)
from opencoach.planning.sessions.prescription import strength
from opencoach.planning.sessions.prescription.exercise_guide import EXERCISE_GUIDES


def test_chaque_fiche_d_execution_a_sa_fiche_catalogue():
    assert set(CATALOG) == set(EXERCISE_GUIDES)
    assert len(CATALOG) == len(EXERCISES)


def test_les_seances_n_utilisent_que_des_exercices_du_catalogue():
    names = {item.name for session in GYM_SESSIONS for item in session.exercises}
    names |= {item.name for session in HIIT_SESSIONS for item in session.moves}
    for library in (strength._LOWER_BODY, strength._CORE, strength._UPPER_BODY, strength._FULL_BODY):
        names |= {item.name for level in library.values() for item in level}
    assert names - set(CATALOG) == set()


def test_fiches_coherentes():
    for exercise in EXERCISES:
        assert exercise.pattern in PATTERNS, exercise.name
        assert exercise.level in (1, 2, 3), exercise.name
        assert set(exercise.muscles) <= set(MUSCLES), exercise.name
        assert exercise.primary_muscles, exercise.name
        assert set(exercise.equipment) <= set(EQUIPMENT), exercise.name
        assert set(exercise.joints) <= set(JOINTS), exercise.name
        assert set(exercise.tags) <= set(TAGS), exercise.name
        assert exercise.dose in ("reps", "time", "distance"), exercise.name
        for other in (exercise.easier, exercise.harder):
            if other:
                assert other in CATALOG and other != exercise.name, (exercise.name, other)


def test_versions_plus_faciles_vraiment_plus_faciles():
    for exercise in EXERCISES:
        if exercise.easier:
            assert CATALOG[exercise.easier].level <= exercise.level, exercise.name
        if exercise.harder:
            assert CATALOG[exercise.harder].level >= exercise.level, exercise.name


def test_chaque_mouvement_a_un_exercice_sans_materiel_ou_presque():
    # Sans aucun matériel, on peut toujours faire une séance corps entier.
    bare = {exercise.pattern for exercise in EXERCISES if exercise.available_with(frozenset())}
    assert {"squat", "lunge", "hinge", "glute", "plyo", "push", "pull", "core_front", "core_side", "core_back"} <= bare


def test_materiel():
    assert owned_equipment(["dumbbell", "inconnu", "band"]) == frozenset({"dumbbell", "band"})
    goblet = CATALOG["Squat gobelet"]
    assert not goblet.available_with(frozenset())
    assert goblet.available_with(frozenset({"kettlebell"}))
    assert goblet.available_with(frozenset({"gym"}))


def test_routes_catalogue_et_materiel():
    from uuid import uuid4

    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.commit()
        profile_id = profile.id

    def _db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    try:
        http = TestClient(app)
        catalog = http.get("/api/coach/exercises").json()
        assert len(catalog["exercises"]) == len(EXERCISES)
        pompes = next(item for item in catalog["exercises"] if item["name"] == "Pompes")
        assert pompes["primary"] == ["pecs"] and pompes["how"] and pompes["breath"]
        assert catalog["labels"]["equipment"]["dumbbell"] == "Haltères"

        assert http.get("/api/profile/strength-equipment").json() == {"equipment": []}
        saved = http.put("/api/profile/strength-equipment", json={"equipment": ["band", "inconnu", "dumbbell"]})
        assert saved.json() == {"equipment": ["band", "dumbbell"]}
        assert http.get("/api/profile/strength-equipment").json() == {"equipment": ["band", "dumbbell"]}
        # Cocher ajoute l'objet au Matériel, avec sa place dans Budget.
        gear = {item["category"]: item for item in http.get("/api/equipment/gear").json()}
        assert set(gear) == {"strength_band", "dumbbell"} and gear["dumbbell"]["name"] == "Haltères"
        # Décocher le range (ses dépenses restent) ; recocher le remet en service, sans doublon.
        http.put("/api/profile/strength-equipment", json={"equipment": ["dumbbell"]})
        gear = {item["category"]: item for item in http.get("/api/equipment/gear").json()}
        assert gear["strength_band"]["active"] is False and gear["dumbbell"]["active"] is True
        http.put("/api/profile/strength-equipment", json={"equipment": ["band", "dumbbell"]})
        listed = http.get("/api/equipment/gear").json()
        assert len(listed) == 2 and all(item["active"] for item in listed)
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
