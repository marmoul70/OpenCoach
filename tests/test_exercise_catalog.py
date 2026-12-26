"""Catalogue des exercices : complet, cohérent, et matériel du profil."""

from __future__ import annotations

from dataclasses import replace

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
    assert owned_equipment(["home"]) == frozenset()
    # Sans charge : l'exercice chargé se fait avec une charge maison.
    goblet = CATALOG["Squat gobelet"]
    assert goblet.available_with(frozenset())
    assert "pack de 6 bouteilles" in goblet.home_load(frozenset())
    assert goblet.home_load(frozenset({"kettlebell"})) is None
    assert goblet.home_load(frozenset({"gym"})) is None
    assert goblet.home_load(frozenset({"band"})) is not None
    assert not CATALOG["Tractions"].available_with(frozenset())


def test_charge_maison_et_version_sans_charge():
    from opencoach.planning.sessions.exercises.catalog import BODYWEIGHT_SWAPS, HOME_LOADS
    from opencoach.planning.sessions.exercises.generator import GenerationRequest, alternatives, dose_for

    loaded = {exercise.name for exercise in EXERCISES if "home" in exercise.equipment}
    assert set(HOME_LOADS) == loaded == set(BODYWEIGHT_SWAPS)
    for name, plain in BODYWEIGHT_SWAPS.items():
        assert CATALOG[plain].equipment == (), name
    request = GenerationRequest(zones=("legs",), level=2)
    assert dose_for(CATALOG["Squat gobelet"], request).reps == "10 · avec un pack de 6 bouteilles d'eau contre la poitrine"
    first = alternatives("Squat gobelet", request, set())[0]
    assert (first.name, first.reps) == ("Squat au poids du corps", "10")
    # Avec des haltères : ni charge maison, ni version sans charge imposée en premier.
    with_weights = GenerationRequest(zones=("legs",), level=2, equipment=frozenset({"dumbbell"}))
    assert dose_for(CATALOG["Squat gobelet"], with_weights).reps == "10"


def test_ressenti_regle_la_seance_suivante():
    from opencoach.planning.sessions.exercises.generator import GenerationRequest, dose_for, generate_session

    base = GenerationRequest(zones=("legs",), level=2, seed=3)
    assert dose_for(CATALOG["Pont fessier"], replace(base, effort=1)).reps == "12"
    assert dose_for(CATALOG["Pont fessier"], replace(base, effort=-1)).reps == "8"
    assert dose_for(CATALOG["Chaise isométrique"], replace(base, effort=-1)).reps == "20 s"
    first = generate_session(base).exercises
    harder = generate_session(replace(base, effort=1, mastered=frozenset(item.name for item in first)))
    easier = generate_session(replace(base, effort=-1, eased=frozenset(item.name for item in first)))

    def average(items):
        return sum(CATALOG[item.name].level for item in items) / len(items)

    assert average(harder.exercises) > average(first)
    assert average(easier.exercises) < average(first)
    # Trop dur : les exercices jugés durs laissent la place à leur version plus facile.
    easier_versions = {CATALOG[item.name].easier for item in first} - {None}
    assert easier_versions & {item.name for item in easier.exercises}
    harder_versions = {CATALOG[item.name].harder for item in first} - {None}
    assert harder_versions & {item.name for item in harder.exercises}
    # Version plus dure : mêmes répétitions (la difficulté vient de l'exercice, pas des deux à la fois).
    for item in harder.exercises:
        if item.name in harder_versions and CATALOG[item.name].dose == "reps":
            assert item.reps.split(" ")[0] == dose_for(CATALOG[item.name], base).reps.split(" ")[0]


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


def test_le_coach_dit_quelle_charge_prendre():
    from opencoach.planning.sessions.exercises.catalog import load_item
    from opencoach.planning.sessions.exercises.generator import GenerationRequest, chosen_load, dose_for

    assert load_item("dumbbell", None, None) is None
    assert load_item("band", None, "strong").label == "l'élastique fort"
    loads = tuple(item for item in (
        load_item("dumbbell", 4, None), load_item("dumbbell", 8, None), load_item("dumbbell", 12.5, None),
        load_item("band", None, "light"), load_item("band", None, "extra"),
    ) if item)
    owned = frozenset({"dumbbell", "band"})
    goblet, curl = CATALOG["Squat gobelet"], CATALOG["Curl biceps haltères"]

    def pick(exercise, goal, effort=0):
        return chosen_load(exercise, GenerationRequest(goal=goal, equipment=owned, loads=loads, effort=effort))

    assert pick(goblet, "strength") == "les haltères de 12,5 kg"
    assert pick(goblet, "endurance") == "les haltères de 8 kg"  # jambes : un cran au-dessus
    assert pick(curl, "endurance") == "les haltères de 4 kg"
    assert pick(curl, "runner") == "les haltères de 8 kg"
    assert pick(goblet, "runner") == "les haltères de 12,5 kg"
    # Dernière séance trop dure : un cran plus léger.
    assert pick(goblet, "runner", effort=-1) == "les haltères de 8 kg"
    assert pick(CATALOG["Rowing élastique"], "endurance") == "l'élastique léger"
    request = GenerationRequest(goal="strength", equipment=owned, loads=loads)
    assert dose_for(goblet, request).reps == "6 · avec les haltères de 12,5 kg"
    # Salle de sport ou objet sans poids indiqué : rien d'imposé.
    assert chosen_load(goblet, GenerationRequest(equipment=frozenset({"gym"}), loads=loads)) is None
    assert chosen_load(goblet, GenerationRequest(equipment=owned)) is None


def test_autres_noms_des_exercices():
    from opencoach.planning.sessions.exercises.catalog import ALIASES

    assert all(name in CATALOG for name in ALIASES)
    assert "fente bulgare" in ALIASES["Squat bulgare"]
    assert "pull-up" in ALIASES["Tractions"]
