"""Réglages → Cartes : fond par défaut, propre à chaque compte."""

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.database.base import Base
from opencoach.database.models import User
from opencoach.database.session import get_db


def test_fond_par_defaut_du_compte():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        users = [User(username=name, email=f"{name}@example.org", password_hash="x") for name in ("un", "deux")]
        session.add_all(users)
        session.commit()
        current = {"id": users[0].id}
        app = create_app()
        app.dependency_overrides[get_db] = lambda: session
        app.dependency_overrides[get_current_user_id] = lambda: current["id"]
        client = TestClient(app)
        url = "/api/map-preferences"
        origin = {"layer": "trail", "marked_trails": False, "heatmap": False, "osm_traces": False}

        assert client.get(url).json() == origin
        chosen = {"layer": "ign", "marked_trails": True, "heatmap": True, "osm_traces": False}
        assert client.put(url, json=chosen).json() == chosen
        assert client.get(url).json() == chosen
        assert client.put(url, json={"layer": "inconnu"}).status_code == 422

        current["id"] = users[1].id
        assert client.get(url).json() == origin

        # Un fond retiré du catalogue ne bloque pas les cartes.
        users[1].map_preferences = {"layer": "ancien"}
        session.commit()
        assert client.get(url).json() == origin
