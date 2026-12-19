"""Parcours associé à une séance : association, carte, envoi à COROS la veille."""

from datetime import date
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.commands import send_tomorrow_training_reminder as reminder_command
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, PlannedRoute, TrainingSession, User
from opencoach.database.session import get_db
from opencoach.integrations.coros.errors import CorosMcpToolError
from opencoach.services import coros_activity_details
from opencoach.services.session_route import send_session_route


class Client:
    def __init__(self, error=None):
        self.calls = []
        self.error = error

    def call_tool(self, name, arguments):
        self.calls.append((name, arguments))
        if self.error:
            raise self.error
        return {"content": [{"type": "text", "text": "accepted"}]}


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setattr(coros_activity_details, "coros_access_token", lambda db, athlete: "jeton")
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    profiles = []
    for _ in range(2):
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profiles.append(AthleteProfile(id=uuid4(), user_id=user.id))
        db.add(profiles[-1])
    mine, other = profiles

    def route(owner, name="Boucle des crêtes"):
        item = PlannedRoute(
            athlete_profile_id=owner.id, name=name, distance_km=10.2, elevation_gain_m=240.0, elevation_loss_m=238.0,
            anchors=[[45.0, 5.0], [45.02, 5.0]],
            legs=[{"mode": "trail", "points": [[45.0, 5.0, 300.0], [45.01, 5.0, 320.0], [45.02, 5.0, 310.0]]}],
            waypoints=[], preview=[[45.0, 5.0], [45.02, 5.0]],
        )
        db.add(item)
        return item

    routes = {"mine": route(mine), "other": route(other, "Pas à moi")}
    session = TrainingSession(
        athlete_profile_id=mine.id, date=date(2026, 12, 20), type="endurance", sport_type="Run",
        title="Endurance facile", duration_minutes=60, intensity="easy",
    )
    db.add(session)
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: mine.id
    return TestClient(app), db, session, routes, mine


def test_associer_voir_puis_retirer(setup):
    client, db, session, routes, _ = setup
    url = f"/api/training-sessions/{session.id}/route"
    assert client.get(url).json() is None
    assert client.put(url, json={"route_id": str(routes["mine"].id)}).status_code == 204
    body = client.get(url).json()
    assert body["name"] == "Boucle des crêtes"
    assert body["distance_km"] == 10.2
    assert body["track"][0] == [45.0, 5.0, 300.0]
    assert body["sent_to_coros"] is False
    assert client.delete(url).status_code == 204
    assert client.get(url).json() is None


def test_parcours_d_un_autre_athlete_refuse(setup):
    client, _, session, routes, _ = setup
    response = client.put(f"/api/training-sessions/{session.id}/route", json={"route_id": str(routes["other"].id)})
    assert response.status_code == 404


def test_supprimer_le_parcours_retire_l_association(setup):
    client, db, session, routes, _ = setup
    client.put(f"/api/training-sessions/{session.id}/route", json={"route_id": str(routes["mine"].id)})
    assert client.delete(f"/api/routes/{routes['mine'].id}").status_code == 204
    db.refresh(session)
    assert session.planned_route_id is None
    assert client.get(f"/api/training-sessions/{session.id}/route").json() is None


def test_envoye_la_veille_une_seule_fois(setup):
    client, db, session, routes, mine = setup
    assert send_session_route(db, mine.id, session.id) is None  # pas de parcours : rien
    client.put(f"/api/training-sessions/{session.id}/route", json={"route_id": str(routes["mine"].id)})
    coros = Client()
    message = send_session_route(db, mine.id, session.id, client_factory=lambda token: coros)
    assert message == "Parcours « Boucle des crêtes » envoyé dans COROS."
    assert coros.calls[0][0] == "uploadRouteFile"
    assert client.get(f"/api/training-sessions/{session.id}/route").json()["sent_to_coros"] is True
    # Le lendemain soir (ou une seconde séance) : pas de doublon.
    again = send_session_route(db, mine.id, session.id, client_factory=lambda token: coros)
    assert again == "Parcours « Boucle des crêtes » déjà dans COROS."
    assert len(coros.calls) == 1
    # Parcours modifié : renvoyé.
    routes["mine"].legs = [{"mode": "trail", "points": [[45.0, 5.0, 300.0], [45.03, 5.0, 330.0]]}]
    db.commit()
    send_session_route(db, mine.id, session.id, client_factory=lambda token: coros)
    assert len(coros.calls) == 2


def test_doublon_coros_sans_erreur_et_erreur_expliquee(setup):
    client, db, session, routes, mine = setup
    client.put(f"/api/training-sessions/{session.id}/route", json={"route_id": str(routes["mine"].id)})
    duplicate = Client(CorosMcpToolError("route already exists"))
    assert "déjà dans COROS" in send_session_route(db, mine.id, session.id, client_factory=lambda token: duplicate)
    routes["mine"].coros_sent_hash = None
    db.commit()
    broken = Client(CorosMcpToolError("server error"))
    assert send_session_route(db, mine.id, session.id, client_factory=lambda token: broken) == (
        "Parcours non envoyé : COROS a refusé le parcours. Réessaie plus tard."
    )


def test_rappel_du_soir_envoie_le_parcours_meme_si_la_seance_echoue(setup, monkeypatch):
    from fastapi import HTTPException

    from opencoach.database.models import IntegrationConnection

    client, db, session, routes, mine = setup
    db.add(IntegrationConnection(athlete_profile_id=mine.id, provider="coros", enabled=True))
    db.commit()
    client.put(f"/api/training-sessions/{session.id}/route", json={"route_id": str(routes["mine"].id)})

    def refused(**_kwargs):
        raise HTTPException(status_code=422, detail="COROS refuse le renforcement.")

    monkeypatch.setattr(reminder_command, "push_training_session_to_coros", refused)
    coros = Client()
    monkeypatch.setattr("opencoach.integrations.coros.client.CorosMcpClient", lambda token: coros)
    message = reminder_command._sync_session_to_coros(db, athlete_profile_id=mine.id, session_id=session.id)
    assert message == (
        "Synchronisation COROS non effectuée : COROS refuse le renforcement. "
        "Parcours « Boucle des crêtes » envoyé dans COROS."
    )
    assert coros.calls[0][0] == "uploadRouteFile"


def test_le_parcours_survit_a_une_semaine_refaite(setup):
    """Le coach met la séance à jour (même identifiant) : l'association reste."""

    from dataclasses import replace

    from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository

    client, db, session, routes, mine = setup
    client.put(f"/api/training-sessions/{session.id}/route", json={"route_id": str(routes["mine"].id)})
    repository = SqlTrainingSessionRepository(db)
    current = repository.get_session(mine.id, session.id)
    repository.save_session(mine.id, replace(current, title="Endurance active", duration_minutes=70))
    db.refresh(session)
    assert session.title == "Endurance active"
    assert session.planned_route_id == routes["mine"].id
