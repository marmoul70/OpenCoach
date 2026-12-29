"""« Valider la séance et le parcours » : une seule action depuis « Trouver une pente »."""

from datetime import date
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api import coros as coros_api
from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, PlannedRoute, TrainingSession, User
from opencoach.database.session import get_db
from opencoach.services import coros_activity_details, coros_routes
from opencoach.services import slope_finder as service

_START = (45.0, 5.0)
_CLIMB = [[45.001, 5.0, 300.0], [45.006, 5.0, 360.0]]


def _workout(db, athlete, session, start, points, name, climb_m=None):
    warmup = next(block["duration_minutes"] for block in session.prescription["blocks"] if block["phase"] == "warmup")
    leg = [[*start, 290.0], [45.001, 5.0, 300.0]]
    return {
        "draft": {
            "name": name,
            "anchors": [list(start), [45.001, 5.0], list(start)],
            "legs": [{"mode": "trail", "points": leg}, {"mode": "trail", "points": list(reversed(leg))}],
            "waypoints": [],
        },
        "plan": {"warmup_minutes": warmup, "warmup_needed_minutes": None},
    }


@pytest.fixture
def setup(monkeypatch):
    sent = []
    pushed = []
    monkeypatch.setattr(coros_api, "push_training_session_to_coros", lambda session_id, *a, **kw: pushed.append(session_id) or {})
    monkeypatch.setattr(service, "session_workout", _workout)
    monkeypatch.setattr(service, "session_target", lambda db, athlete, session: {"session_id": str(session.id)})
    monkeypatch.setattr(coros_activity_details, "coros_access_token", lambda db, athlete: "jeton")
    monkeypatch.setattr(coros_routes, "send_route_to_coros", lambda db, athlete, **kw: sent.append(kw["name"]))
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
    session = TrainingSession(
        athlete_profile_id=mine.id, date=date(2026, 12, 29), type="uphill_threshold", sport_type="TrailRun",
        title="Seuil en montée", duration_minutes=70, intensity="hard", status="planned",
        prescription={"version": 2, "blocks": [
            {"phase": "warmup", "duration_minutes": 20}, {"phase": "main", "duration_minutes": 40},
            {"phase": "cooldown", "duration_minutes": 10},
        ]},
    )
    db.add(session)
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: mine.id
    return TestClient(app), db, session, other, sent, pushed


def _body(warmup=None):
    return {"start": list(_START), "points": _CLIMB, "name": "Seuil en montée · Côte test", "climb_length_m": 600, "warmup_minutes": warmup}


def _states(body):
    return {step["key"]: step["status"] for step in body["steps"]}


def test_seance_deja_sur_la_montre_tout_part_tout_de_suite(setup):
    client, db, session, _, sent, pushed = setup
    session.coros_workout_id = "plan-1"
    db.commit()
    response = client.post(f"/api/climbs/session/{session.id}/apply", json=_body(30))
    assert response.status_code == 200, response.text
    body = response.json()
    db.refresh(session)
    assert session.duration_minutes == 80
    assert session.prescription["warmup_extended"] == {"from": 20, "to": 30}
    route = db.scalar(select(PlannedRoute))
    assert str(route.id) == body["route_id"] == str(session.planned_route_id)
    assert pushed == [session.id]
    assert sent == ["Seuil en montée · Côte test"]
    assert body["ok"] is True
    assert _states(body) == {"warmup": "ok", "watch": "ok", "route": "ok", "gpx": "ok"}


def test_pas_encore_sur_la_montre_le_gpx_attend_la_veille(setup):
    client, db, session, _, sent, pushed = setup
    response = client.post(f"/api/climbs/session/{session.id}/apply", json=_body())
    assert response.status_code == 200, response.text
    body = response.json()
    db.refresh(session)
    assert session.duration_minutes == 70
    assert "warmup_extended" not in session.prescription
    assert session.planned_route_id is not None
    assert sent == [] and pushed == []
    assert _states(body) == {"watch": "skipped", "route": "ok", "gpx": "skipped"}


def test_envoi_coros_refuse_etape_en_erreur(setup, monkeypatch):
    client, db, session, _, sent, _pushed = setup
    session.coros_workout_id = "plan-1"
    db.commit()

    def refuse(db, athlete, **kw):
        raise coros_routes.CorosRouteError("COROS ne répond pas")

    monkeypatch.setattr(coros_routes, "send_route_to_coros", refuse)
    body = client.post(f"/api/climbs/session/{session.id}/apply", json=_body()).json()
    assert body["ok"] is False
    assert _states(body)["route"] == "ok" and _states(body)["gpx"] == "error"


def test_seance_d_un_autre_athlete_ou_faite(setup):
    client, db, session, other, _, _ = setup
    foreign = TrainingSession(
        athlete_profile_id=other.id, date=date(2026, 12, 29), type="uphill_threshold", sport_type="TrailRun",
        title="Pas à moi", duration_minutes=70, status="planned", prescription={"blocks": []},
    )
    db.add(foreign)
    db.commit()
    assert client.post(f"/api/climbs/session/{foreign.id}/apply", json=_body()).status_code == 404
    session.status = "completed"
    db.commit()
    assert client.post(f"/api/climbs/session/{session.id}/apply", json=_body()).status_code == 422
    assert db.scalar(select(PlannedRoute)) is None


def test_nouvel_essai_apres_echec_du_parcours(setup, monkeypatch):
    """L'échauffement déjà allongé ne fait plus échouer un nouvel essai ; la montre est renvoyée."""

    client, db, session, _, _sent, pushed = setup
    session.coros_workout_id = "plan-1"
    db.commit()

    def broken(*args, **kwargs):
        raise RuntimeError("BRouter en panne")

    monkeypatch.setattr(service, "session_workout", broken)
    first = client.post(f"/api/climbs/session/{session.id}/apply", json=_body(30)).json()
    assert _states(first)["warmup"] == "ok" and _states(first)["route"] == "error"
    assert db.scalar(select(PlannedRoute)) is None

    monkeypatch.setattr(service, "session_workout", _workout)
    second = client.post(f"/api/climbs/session/{session.id}/apply", json=_body(30))
    assert second.status_code == 200, second.text
    assert _states(second.json()) == {"warmup": "ok", "watch": "ok", "route": "ok", "gpx": "ok"}
    db.refresh(session)
    assert session.duration_minutes == 80
    assert pushed == [session.id, session.id]


def test_parcours_non_associe_retire(setup, monkeypatch):
    client, db, session, _, _sent, _pushed = setup
    from opencoach.services import session_route

    def refuse(*args, **kwargs):
        raise LookupError("séance introuvable")

    monkeypatch.setattr(session_route, "attach_route", refuse)
    body = client.post(f"/api/climbs/session/{session.id}/apply", json=_body()).json()
    assert body["ok"] is False and _states(body)["route"] == "error"
    assert db.scalar(select(PlannedRoute)) is None
