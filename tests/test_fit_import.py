"""Import d'une sortie depuis un fichier FIT (export Strava)."""

from datetime import date, datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from coros_fit_builder import build_fit
from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityStream, AthleteProfile, Race, User
from opencoach.services.fit_import import import_fit_activity

START = datetime(2026, 11, 29, 8, 30, tzinfo=timezone.utc)


def _fit() -> bytes:
    records = [(second, second * 3.0, 140 + second // 60, 3.0, 85, 250) for second in range(0, 1201, 10)]
    laps = [(0, 600, 1800.0, 142, 150, 3.0, 40), (600, 1200, 1800.0, 152, 160, 3.0, 25)]
    return build_fit(start=START, records=records, laps=laps)


def _db():
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    profile = AthleteProfile(user=User(email=f"{uuid4()}@example.test", username="athlete", active=True))
    db.add(profile)
    db.commit()
    return db, profile


def test_import_creates_activity_with_detail_and_reuses_duplicates():
    db, profile = _db()

    result = import_fit_activity(db, profile.id, _fit(), file_name="Trail des Crêtes.fit")
    activity = result.activity
    assert result.created is True
    assert activity.provider == "fit"
    assert activity.name == "Trail des Crêtes"
    assert activity.start_at == START.replace(tzinfo=None)
    assert activity.start_at_local == datetime(2026, 11, 29, 9, 30)
    assert activity.sport_type == "Trail"  # nom contenant « trail »
    assert activity.distance_m == 3600.0
    assert activity.elapsed_time_seconds == 1200
    assert activity.average_heart_rate is not None
    streams = db.scalars(select(ActivityStream.stream_type).where(ActivityStream.activity_id == activity.id)).all()
    assert {"heartrate", "distance", "time"} <= set(streams)

    again = import_fit_activity(db, profile.id, _fit(), file_name="copie.fit")
    assert again.created is False
    assert again.activity.id == activity.id
    assert len(db.scalars(select(Activity)).all()) == 1


def test_api_imports_and_links_race():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    db, profile = _db()
    race = Race(
        athlete_profile_id=profile.id, date=date(2026, 11, 29), name="Trail des Crêtes", location="Vosges",
        race_type="trail", priority="A", distance_km=3.6, status="completed",
    )
    db.add(race)
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)

    bad = client.post("/api/activities/import-fit?file_name=x.fit", content=b"pas un fit")
    assert bad.status_code == 422

    response = client.post(f"/api/activities/import-fit?file_name=crêtes.fit&race_id={race.id}", content=_fit())
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["created"] is True and body["linked_race"] is True
    db.refresh(race)
    assert str(race.activity_id) == body["activity_id"]


def test_api_change_le_sport_et_limite_la_liste_a_la_periode():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    db, profile = _db()
    activity = import_fit_activity(db, profile.id, _fit(), file_name="ski.fit").activity
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)

    assert client.put(f"/api/activities/{activity.id}/sport", json={"sport_type": "Licorne"}).status_code == 422
    response = client.put(f"/api/activities/{activity.id}/sport", json={"sport_type": "Ski de fond"})
    assert response.status_code == 200 and response.json() == {"sport_type": "Ski de fond"}
    db.refresh(activity)
    assert activity.sport_type == "Ski de fond"
    assert client.put(f"/api/activities/{uuid4()}/sport", json={"sport_type": "Trail"}).status_code == 404

    assert len(client.get("/api/activities?since=2026-11-20").json()) == 1
    assert client.get("/api/activities?since=2026-11-30").json() == []
    assert len(client.get("/api/activities").json()) == 1
    assert client.get("/api/activities/previews?since=2026-12-05").json() == {}
    assert str(activity.id) in client.get("/api/activities/previews?since=2026-11-20").json()
