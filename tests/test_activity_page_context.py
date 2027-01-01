"""Page d'une sortie : météo, matériel et montre."""

from datetime import datetime, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from coros_fit_builder import build_fit
from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import (
    Activity,
    ActivityEquipmentAssignment,
    AthleteProfile,
    Shoe,
    User,
    Watch,
)
from opencoach.database.session import get_db
from opencoach.integrations.coros.fit_detail import read_coros_fit
from opencoach.weather import activity_weather as weather_module
from opencoach.weather.activity_weather import activity_weather, summarize_hours

START = datetime(2026, 12, 8, 8, 47, tzinfo=timezone.utc)
REFERENCE = datetime(2026, 12, 1, 12, 0)


def _hourly():
    return {
        "time": ["2026-12-08T08:00", "2026-12-08T09:00", "2026-12-08T10:00"],
        "temperature_2m": [-2.3, -2.1, 0.5],
        "apparent_temperature": [-5.6, -5.2, -2.0],
        "relative_humidity_2m": [95, 93, 80],
        "precipitation": [0.0, 0.2, 1.0],
        "weather_code": [48, 48, 61],
        "wind_speed_10m": [4, 6, 12],
        "wind_direction_10m": [350, 10, 90],
    }


def test_meteo_moyenne_pendant_la_sortie():
    start = START
    end = datetime(2026, 12, 8, 9, 46, tzinfo=timezone.utc)

    result = summarize_hours(_hourly(), start, end)

    # Heures de 8 h et 9 h seulement (la sortie finit avant 10 h).
    assert result["temperature_c"] == -2.2
    assert result["temperature_min_c"] == -2.3
    assert result["precipitation_mm"] == 0.2
    assert result["weather_code"] == 48
    assert result["wind_speed_kmh"] == 5
    # Moyenne circulaire : 350° et 10° donnent le nord.
    assert result["wind_direction_deg"] == 0
    assert summarize_hours({"time": []}, start, end) is None


def test_archive_pour_une_sortie_ancienne_et_cache():
    weather_module.clear_cache()
    calls = []

    def fetch(url, params):
        calls.append((url, params))
        return {"hourly": _hourly()}

    kwargs = dict(latitude=47.648, longitude=6.585, start_at=START.replace(tzinfo=None), duration_seconds=3580, fetch=fetch)
    activity_weather(now=datetime(2026, 12, 8, 12, tzinfo=timezone.utc), **kwargs)
    activity_weather(now=datetime(2026, 12, 8, 12, tzinfo=timezone.utc), **kwargs)
    assert len(calls) == 1
    assert calls[0][0].startswith("https://api.open-meteo.com")
    assert calls[0][1]["latitude"] == 47.65
    assert calls[0][1]["timezone"] == "UTC"

    weather_module.clear_cache()
    activity_weather(now=datetime(2027, 1, 20, tzinfo=timezone.utc), **kwargs)
    assert calls[1][0].startswith("https://archive-api.open-meteo.com")
    weather_module.clear_cache()


def test_nom_de_la_montre_lu_dans_le_fit():
    content = build_fit(start=START, records=[(0, 0.0, 120, 3.0, 88, 250), (1, 3.0, 121, 3.0, 88, 250)], laps=[])
    detail, device = read_coros_fit(content, "1")
    assert detail.streams.time is not None
    # L'encodeur de test n'écrit pas de device_info.
    assert device is None


@pytest.fixture
def context():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, expire_on_commit=False)
    db = Session()
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.flush()
    for shoe_id, km in (("trabuco", 880.0), ("nimbus", 500.0)):
        db.add(Shoe(
            id=shoe_id,
            athlete_profile_id=profile.id,
            model=shoe_id.title(),
            brand="Asics",
            active=True,
            category="trail",
            preferred=False,
            distance_km=km,
            baseline_distance_km=km,
            mileage_reference_at=REFERENCE,
        ))
    db.add(Watch(id="w1", athlete_profile_id=profile.id, model="PACE 4 Pro", brand="COROS", active=True))
    recent = Activity(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros",
        provider_activity_id="recent", name="Trail", sport_type="Trail",
        start_at=datetime(2026, 12, 8, 8, 47), distance_m=9920,
    )
    old = Activity(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros",
        provider_activity_id="old", name="Trail", sport_type="Trail",
        start_at=datetime(2026, 11, 2, 8, 0), distance_m=12000,
    )
    db.add_all([recent, old])
    db.flush()
    db.add(ActivityEquipmentAssignment(
        athlete_profile_id=profile.id, activity_id=recent.id, shoe_id="trabuco",
        distance_km=9.92, assignment_source="automatic",
    ))
    db.query(Shoe).filter(Shoe.id == "trabuco").update({"distance_km": 889.92})
    db.commit()

    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    yield TestClient(app), db, profile, recent, old
    db.close()
    engine.dispose()


def test_materiel_de_la_sortie_et_changement_de_paire(context):
    client, db, _, recent, _ = context

    detail = client.get("/api/activities/provider/coros/recent/detail").json()
    equipment = detail["equipment"]
    assert equipment["shoe"]["id"] == "trabuco"
    assert equipment["shoe_editable"] is True
    assert equipment["watch"] == "COROS PACE 4 Pro"
    assert {shoe["id"] for shoe in equipment["shoe_options"]} == {"trabuco", "nimbus"}
    # Sans détail importé ni ressenti noté.
    assert detail["climbs"] == []
    assert detail["best_efforts"] == {"distances": [], "power": []}
    assert detail["athlete_feel"] is None

    response = client.put(f"/api/activities/{recent.id}/shoe", json={"shoe_id": "nimbus"})
    assert response.status_code == 200
    assert response.json()["shoe"]["id"] == "nimbus"
    assert db.get(Shoe, "nimbus").distance_km == pytest.approx(509.92)
    assert db.get(Shoe, "trabuco").distance_km == pytest.approx(880.0)

    response = client.put(f"/api/activities/{recent.id}/shoe", json={"shoe_id": None})
    assert response.json()["shoe"] is None
    assert db.get(Shoe, "nimbus").distance_km == pytest.approx(500.0)


def test_sortie_anterieure_au_kilometrage_de_depart(context):
    client, db, _, _, old = context

    detail = client.get("/api/activities/provider/coros/old/detail").json()
    assert detail["equipment"]["shoe_editable"] is False

    response = client.put(f"/api/activities/{old.id}/shoe", json={"shoe_id": "nimbus"})
    assert response.status_code == 422
    assert db.get(Shoe, "nimbus").distance_km == 500.0


def test_meteo_sans_gps_utilise_le_lieu_du_profil(context, monkeypatch):
    client, db, profile, recent, _ = context
    assert client.get(f"/api/activities/{recent.id}/weather").json() == {
        "available": False, "location": None, "weather": None,
    }

    profile.latitude, profile.longitude = 47.62, 6.15
    db.commit()
    seen = {}

    def fake_weather(**kwargs):
        seen.update(kwargs)
        return summarize_hours(_hourly(), START, datetime(2026, 12, 8, 9, 46, tzinfo=timezone.utc))

    monkeypatch.setattr(weather_module, "activity_weather", fake_weather)
    body = client.get(f"/api/activities/{recent.id}/weather").json()
    # Le vrai résumé de la météo passe en entier la vérification de la réponse.
    assert body == {"available": True, "location": "profile", "weather": fake_weather()}
    assert body["weather"]["temperature_c"] == -2.2
    assert seen["latitude"] == 47.62
    assert seen["start_at"] == datetime(2026, 12, 8, 8, 47)


def test_ressenti_de_la_montre_dans_la_page(context):
    client, db, profile, recent, _ = context
    from opencoach.database.models import CorosDailyData

    db.add(CorosDailyData(
        athlete_profile_id=profile.id,
        metric_date=recent.start_at.date(),
        category="activities",
        payload={"activities": [{
            "labelId": "recent",
            "activity_detail": {"text": "Training Focus: Tempo\nPerceived Effort: Somewhat Tired"},
        }]},
    ))
    db.commit()

    detail = client.get(f"/api/activities/{recent.id}/detail").json()
    assert detail["athlete_feel"] == {
        "source": "coros", "level": 4, "label": "Plutôt fatigué", "raw": "Somewhat Tired",
    }
    assert detail["coros_record"]["labelId"] == "recent"
    assert detail["coach_analysis"]["observations"] == ["Ressenti « Plutôt fatigué » en fin de sortie."]


def test_meteo_sortie_inconnue(context):
    client = context[0]
    assert client.get(f"/api/activities/{uuid4()}/weather").status_code == 404


def test_recuperer_le_detail_d_une_sortie_ancienne(context, monkeypatch):
    from opencoach.integrations.coros import client as client_module
    from opencoach.services import coros_activity_details as details

    client, db, profile, _recent, old = context
    statuses = iter(["imported", "quota"])
    monkeypatch.setattr(details, "coros_access_token", lambda db, profile_id: "jeton")
    monkeypatch.setattr(client_module, "CorosMcpClient", lambda token: object())
    monkeypatch.setattr(
        details, "import_single_activity_detail",
        lambda db, profile_id, activity, coros_client: next(statuses),
    )

    response = client.post(f"/api/activities/{old.id}/detail/fetch")
    assert response.status_code == 200 and response.json() == {"status": "imported"}

    response = client.post(f"/api/activities/{old.id}/detail/fetch")
    assert response.status_code == 429 and "Réessaie demain" in response.json()["detail"]

    monkeypatch.setattr(details, "coros_access_token", lambda db, profile_id: None)
    assert client.post(f"/api/activities/{old.id}/detail/fetch").status_code == 409
    assert client.post(f"/api/activities/{uuid4()}/detail/fetch").status_code == 404
