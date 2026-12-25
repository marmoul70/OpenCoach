"""Paire du jour : proposée par le coach (rotation, séances clés), changée par l'athlète."""

from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.personal_advice import AthleteAdviceContext, ShoeSummary, proposed_shoe, shoe_reason, suggested_shoe
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, User
from opencoach.database.models.shoe import Shoe as ShoeModel
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.session import get_db
from opencoach.models import TrainingSession

TODAY = date(2027, 3, 10)


def _session(kind="aerobic_easy", sport="Run"):
    return TrainingSession(id=None, date=TODAY, type=kind, sport_type=sport, title="Séance", description="", duration_minutes=50)


ROAD_A = ShoeSummary("Marque A Route", "road", preferred=True, distance_km=300, id="a", last_used_on=TODAY - timedelta(days=1))
ROAD_B = ShoeSummary("Marque B Route", "road", distance_km=500, id="b", last_used_on=TODAY - timedelta(days=4))
ROAD_WORN = ShoeSummary("Marque C Route", "road", distance_km=900, warning_distance_km=700, id="c", last_used_on=None)
TRAIL = ShoeSummary("Marque D Trail", "trail", preferred=True, distance_km=100, id="d")


def test_rotation_en_endurance_et_preferee_pour_les_seances_cles():
    shoes = (ROAD_A, ROAD_B, ROAD_WORN, TRAIL)
    assert proposed_shoe(_session(), shoes).id == "b"  # la moins portée récemment, pas l'usée
    assert proposed_shoe(_session("threshold"), shoes).id == "a"
    assert proposed_shoe(_session("uphill_strength"), shoes).id == "d"
    assert proposed_shoe(_session("strength_core"), shoes) is None
    assert proposed_shoe(_session(), (ROAD_WORN,)).id == "c"  # rien d'autre : l'usée quand même


def test_choix_de_l_athlete_et_raisons():
    shoes = (ROAD_A, ROAD_B, TRAIL)
    context = AthleteAdviceContext(shoes=shoes, chosen_shoe_id="a")
    assert suggested_shoe(_session(), context).id == "a"
    assert shoe_reason(_session(), ROAD_A, context) == "Tu l'as choisie pour cette séance."
    plain = AthleteAdviceContext(shoes=shoes)
    assert "faire tourner tes paires" in shoe_reason(_session(), ROAD_B, plain)
    assert "séances clés" in shoe_reason(_session("vo2max"), ROAD_A, plain)
    assert shoe_reason(_session("uphill_strength"), TRAIL, plain) == "Accroche pour les sentiers."
    # Choix d'une paire rangée depuis : proposition du coach.
    assert suggested_shoe(_session(), AthleteAdviceContext(shoes=shoes, chosen_shoe_id="zz")).id == "b"


def test_route_changer_puis_revenir_a_la_proposition():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
        profiles = [AthleteProfile(id=uuid4(), user_id=user.id) for user in users]
        db.add_all(users)
        db.flush()
        db.add_all(profiles)
        db.add_all([
            ShoeModel(id="s1", athlete_profile_id=profiles[0].id, model="Route 1", brand="Marque A", active=True, category="road", preferred=True, distance_km=200),
            ShoeModel(id="s2", athlete_profile_id=profiles[0].id, model="Route 2", brand="Marque B", active=True, category="road", preferred=False, distance_km=50),
            ShoeModel(id="other", athlete_profile_id=profiles[1].id, model="X", brand="Marque C", active=True, category="road", preferred=False, distance_km=0),
        ])
        session_id = uuid4()
        db.add(TrainingSessionModel(
            id=session_id, athlete_profile_id=profiles[0].id, date=TODAY, type="aerobic_easy", sport_type="Run",
            title="Footing", description="", duration_minutes=45, intensity="easy", status="planned",
        ))
        db.commit()
        current = {"id": profiles[0].id}

        def override_db():
            with factory() as session:
                yield session

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: current["id"]
        try:
            client = TestClient(app)
            first = client.get(f"/api/training-sessions/{session_id}/shoe").json()
            assert first["chosen"] is False and first["shoe_id"] == first["proposed_id"]
            assert {item["id"] for item in first["shoes"]} == {"s1", "s2"}
            changed = client.put(f"/api/training-sessions/{session_id}/shoe", json={"shoe_id": "s2"}).json()
            assert changed["shoe_id"] == "s2" and changed["chosen"] is True
            assert client.put(f"/api/training-sessions/{session_id}/shoe", json={"shoe_id": "other"}).status_code == 404
            back = client.put(f"/api/training-sessions/{session_id}/shoe", json={"shoe_id": None}).json()
            assert back["chosen"] is False
            current["id"] = profiles[1].id
            assert client.get(f"/api/training-sessions/{session_id}/shoe").status_code == 404
        finally:
            app.dependency_overrides.clear()
    engine.dispose()
