"""Mes séances de renfo et historique des séances à la carte faites."""

from __future__ import annotations

from uuid import UUID
from datetime import datetime, timedelta
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.services import strength_sessions


@pytest.fixture
def setup():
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
        yield TestClient(app), engine, profile_id
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


EXERCISES = [{"name": "Pompes", "sets": 3, "reps": "10"}, {"name": "Fentes arrière", "sets": 3, "reps": "10 par jambe"}]


def test_garder_modifier_supprimer(setup):
    http, _, _ = setup
    assert http.post("/api/coach/strength/mine", json={"name": "x", "exercises": [{"name": "Inconnu", "sets": 3, "reps": "10"}]}).status_code == 422
    created = http.post("/api/coach/strength/mine", json={"name": "  Ma séance haut  ", "exercises": EXERCISES})
    assert created.status_code == 201
    saved = created.json()
    assert saved["name"] == "Ma séance haut" and saved["minutes"] > 4 and saved["exercises"][0]["how"]
    updated = http.put(f"/api/coach/strength/mine/{saved['id']}", json={"name": "Autre nom", "exercises": EXERCISES[:1]}).json()
    assert updated["name"] == "Autre nom" and len(updated["exercises"]) == 1
    mine = http.get("/api/coach/strength/mine").json()
    assert [item["name"] for item in mine["sessions"]] == ["Autre nom"] and mine["history"] == []
    assert http.delete(f"/api/coach/strength/mine/{saved['id']}").status_code == 204
    assert http.delete(f"/api/coach/strength/mine/{saved['id']}").status_code == 404
    assert http.put(f"/api/coach/strength/mine/{uuid4()}", json={"name": "a", "exercises": EXERCISES}).status_code == 404


def test_seance_faite_notee_et_moins_proposee(setup):
    http, engine, profile_id = setup
    saved = http.post("/api/coach/strength/mine", json={"name": "Jambes", "exercises": EXERCISES}).json()
    assert http.post("/api/coach/strength/done", json={"title": "Jambes", "exercises": EXERCISES, "saved_id": saved["id"]}).status_code == 201
    mine = http.get("/api/coach/strength/mine").json()
    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    assert mine["sessions"][0]["last_done_on"] == today.isoformat()
    assert mine["history"][0] == {"done_on": today.isoformat(), "title": "Jambes", "count": 2}
    with Session(engine) as db:
        assert strength_sessions.recent_exercise_names(db, profile_id, today) == {"Pompes", "Fentes arrière"}
        assert strength_sessions.recent_exercise_names(db, profile_id, today + timedelta(days=30)) == frozenset()


def test_seance_du_plan_faite_comptee_comme_recente(setup):
    _, engine, profile_id = setup
    from opencoach.database.models import TrainingSession
    from opencoach.planning.sessions.prescription.strength import StrengthExercise, describe_strength_exercises

    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    description = describe_strength_exercises((StrengthExercise("Squat gobelet", 3, "10"),))
    with Session(engine) as db:
        db.add(TrainingSession(
            athlete_profile_id=profile_id, date=today - timedelta(days=2), type="strength", sport_type="strength",
            title="Renfo", description=description, duration_minutes=30, status="completed",
            prescription={"work_structure": {"description": description}},
        ))
        db.commit()
        assert strength_sessions.recent_exercise_names(db, profile_id, today) == {"Squat gobelet"}


def test_exercices_bornes():
    cleaned = strength_sessions.clean_exercises([{"name": "Pompes", "sets": 99, "reps": ""}])
    assert cleaned == [{"name": "Pompes", "sets": 10, "reps": "10"}]
    with pytest.raises(strength_sessions.StrengthSessionError):
        strength_sessions.clean_exercises([])


def test_seances_du_plan_prevues_comptent_pour_la_rotation(setup):
    from opencoach.database.models import TrainingSession

    _, engine, profile_id = setup
    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    with Session(engine) as db:
        for offset, name, status in ((-3, "Squat gobelet", "planned"), (-20, "Pompes", "planned"), (2, "Gainage planche", "planned")):
            description = f"Exercices : 1) {name} 3 × 10."
            db.add(TrainingSession(
                athlete_profile_id=profile_id, date=today + timedelta(days=offset), type="strength_lower_body",
                sport_type="strength", title="Renfo", description=description, duration_minutes=30, status=status,
                prescription={"work_structure": {"description": description}},
            ))
        db.commit()
        # Pas faite mais prévue il y a 3 jours : comptée ; trop ancienne ou à venir : non.
        assert strength_sessions.planned_exercise_names(db, profile_id, today) == {"Squat gobelet"}
        assert "Squat gobelet" in strength_sessions.strength_context(db, profile_id, today).recent


def test_page_renfo_historique_a_venir_regularite(setup):
    from opencoach.database.models import TrainingSession

    http, engine, profile_id = setup
    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    from opencoach.planning.sessions.prescription.strength import StrengthExercise, describe_strength_exercises

    description = describe_strength_exercises((StrengthExercise("Squat gobelet", 3, "10"), StrengthExercise("Pompes", 2, "12")))
    with Session(engine) as db:
        for offset, status, key in ((-3, "completed", "w1"), (-1, "completed", None), (-2, "missed", "w1"), (2, "planned", "w2"), (40, "planned", "w9")):
            db.add(TrainingSession(
                athlete_profile_id=profile_id, date=today + timedelta(days=offset), type="strength", sport_type="strength",
                title=f"Renfo {offset}", description=description, duration_minutes=25, status=status, planning_key=key,
                prescription={"work_structure": {"description": description}},
            ))
        db.add(TrainingSession(
            athlete_profile_id=profile_id, date=today - timedelta(days=1), type="easy_run", sport_type="run",
            title="Footing", duration_minutes=40, status="completed",
        ))
        db.commit()
    assert http.post("/api/coach/strength/done", json={"title": "Jambes à la carte", "exercises": EXERCISES}).status_code == 201

    data = http.get("/api/coach/strength/overview").json()
    assert [item["kind"] for item in data["history"]] == ["carte", "extra", "programme"]
    assert [item["title"] for item in data["history"]] == ["Jambes à la carte", "Renfo -1", "Renfo -3"]
    done = data["history"][1]
    assert [e["name"] for e in done["exercises"]] == ["Squat gobelet", "Pompes"] and done["exercises"][0]["how"]
    assert done["warmup"] and done["session_id"] and done["minutes"] == 25
    assert data["history"][0]["session_id"] and data["history"][0]["minutes"] > 4
    # La séance à la carte est entrée dans le Plan, faite, sans sortie associée ; une seule fois dans la semaine.
    with Session(engine) as db:
        added = db.get(TrainingSession, UUID(data["history"][0]["session_id"]))
        assert added.status == "completed" and added.type == "strength" and added.activity_id is None
        assert added.planning_key is None and added.date == today
    assert sum(1 for item in data["week"] if item["title"] == "Jambes à la carte") == 1
    assert all(item["status"] in {"planned", "completed", "missed"} for item in data["week"])
    stats = data["stats"]
    assert stats["last_30_days"] == 3 and stats["last_done_on"] == today.isoformat()
    assert len(stats["weeks"]) == 8 and sum(week["count"] for week in stats["weeks"]) == 3


def test_ressenti_de_fin_de_seance(setup):
    http, engine, profile_id = setup
    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    names = ["Squat bulgare", "Pont fessier"]
    assert http.post("/api/coach/strength/feeling", json={"title": "Jambes", "feeling": "bof", "exercises": names}).status_code == 422
    hard = http.post("/api/coach/strength/feeling", json={"title": "Jambes", "feeling": "hard", "exercises": [*names, "Inconnu"]})
    assert hard.status_code == 201 and "plus facile" in hard.json()["note"]
    with Session(engine) as db:
        context = strength_sessions.strength_context(db, profile_id, today)
        assert (context.effort, context.eased) == (-1, frozenset(names))
    # Changer d'avis le même jour : un seul ressenti pour la séance.
    http.post("/api/coach/strength/feeling", json={"title": "Jambes", "feeling": "easy", "exercises": names})
    with Session(engine) as db:
        from opencoach.database.models import StrengthFeeling

        assert db.query(StrengthFeeling).count() == 1
        context = strength_sessions.strength_context(db, profile_id, today)
        assert context.effort == 1 and context.eased == frozenset() and set(names) <= context.mastered
    # Une séance créée tient compte du ressenti : un peu plus de répétitions.
    generated = http.post("/api/coach/strength/generate", json={"zones": ["legs"], "minutes": 30, "level": 2}).json()
    assert any(item["reps"].startswith("12") for item in generated["exercises"])
    with Session(engine) as db:
        assert strength_sessions.last_feeling(db, profile_id, today + timedelta(days=strength_sessions.FEELING_DAYS + 1)) is None


def test_poids_et_resistance_du_materiel(setup):
    http, engine, profile_id = setup
    band = http.post("/api/equipment/gear", json={"category": "strength_band", "name": "Élastique rouge", "band_level": "strong"}).json()
    assert band["band_level"] == "strong"
    http.post("/api/budget/entries", json={"kind": "gear", "amount_eur": 30, "purchased_on": None, "new_item": {"name": "Haltères 6 kg", "category": "dumbbell", "load_kg": 6}})
    # Une modification qui ne parle pas de la résistance la garde.
    kept = http.put(f"/api/equipment/gear/{band['id']}", json={"category": "strength_band", "name": "Élastique rouge vif"}).json()
    assert kept["band_level"] == "strong"
    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    with Session(engine) as db:
        labels = [item.label for item in strength_sessions.strength_context(db, profile_id, today).loads]
    assert labels == ["l'élastique fort", "les haltères de 6 kg"]
    generated = http.post("/api/coach/strength/generate", json={"zones": ["upper"], "minutes": 40, "level": 2, "goal": "strength"}).json()
    assert any("avec les haltères de 6 kg" in item["reps"] or "avec l'élastique fort" in item["reps"] for item in generated["exercises"])


def test_poids_oublie_pour_un_autre_type(setup):
    http, engine, profile_id = setup
    bag = http.post("/api/equipment/gear", json={"category": "hydration_vest", "name": "Sac", "load_kg": 3, "band_level": "light"}).json()
    assert bag["load_kg"] is None and bag["band_level"] is None
    weights = http.post("/api/equipment/gear", json={"category": "dumbbell", "name": "Haltères", "load_kg": 8}).json()
    moved = http.put(f"/api/equipment/gear/{weights['id']}", json={"category": "strength_band", "name": "Haltères"}).json()
    assert moved["load_kg"] is None


def test_renfo_de_la_semaine(setup):
    """Semaine en cours : à faire, faite avec la sortie de la montre, séance à la carte ; rien hors de la semaine."""

    from datetime import date

    from opencoach.database.models import Activity, StrengthLog, TrainingSession
    from opencoach.services import strength_page

    _, engine, profile_id = setup
    wednesday = date(2027, 3, 10)
    with Session(engine) as db:
        activity_id = uuid4()
        db.add(Activity(
            id=activity_id, athlete_profile_id=profile_id, provider="coros", provider_activity_id="a1", name="Renfo montre",
            sport_type="Strength", start_at=datetime(2027, 3, 8, 18, tzinfo=ZoneInfo("UTC")), moving_time_seconds=1860,
            average_heart_rate=112.4, calories=210,
        ))
        for day, status, title, linked in (
            (date(2027, 3, 8), "completed", "Renfo lundi", activity_id),
            (date(2027, 3, 13), "planned", "Renfo samedi", None),
            (date(2027, 3, 7), "completed", "Semaine d'avant", None),
            (date(2027, 3, 11), "cancelled", "Annulée", None),
        ):
            db.add(TrainingSession(
                athlete_profile_id=profile_id, date=day, type="strength", sport_type="strength", title=title,
                description="", duration_minutes=25, status=status, activity_id=linked, planning_key="w",
            ))
        db.add(StrengthLog(athlete_profile_id=profile_id, done_on=date(2027, 3, 9), title="Bras à la carte", exercises=EXERCISES))
        db.commit()
        week = strength_page.overview(db, profile_id, wednesday)["week"]
    assert [item["title"] for item in week] == ["Renfo lundi", "Bras à la carte", "Renfo samedi"]
    assert [item["status"] for item in week] == ["completed", "completed", "planned"]
    assert week[0]["activity"] == {
        "provider": "coros", "provider_activity_id": "a1", "name": "Renfo montre", "minutes": 31,
        "average_heart_rate": 112, "calories": 210,
    }
    assert week[1]["activity"] is None and week[1]["kind"] == "carte"
