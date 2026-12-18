"""Régularité (cases par jour, série de semaines) et meilleurs temps de l'année."""

from datetime import date, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import Activity, ActivityDetail, ActivityStream
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.services import best_efforts as module
from opencoach.training.regularity import build_regularity, level_limits


def _loads(start: date, values: list[float]):
    return [(start + timedelta(days=index), value) for index, value in enumerate(values)]


def test_paliers_relatifs_a_la_mediane():
    assert level_limits([0, 50, 100, 150]) == (60.0, 140.0)
    result = build_regularity(_loads(date(2026, 12, 14), [0, 20, 100, 300]), today=date(2026, 12, 17))
    assert [item.level for item in result.days] == [0, 1, 2, 3]


def test_serie_de_semaines_regulieres():
    # Trois semaines à 3 jours actifs, puis une semaine en cours à 1 jour.
    start = date(2026, 11, 23)  # lundi
    week = [50, 0, 50, 0, 50, 0, 0]
    loads = _loads(start, week * 3 + [50, 0, 0, 0])
    result = build_regularity(loads, today=date(2026, 12, 17))
    # La semaine en cours n'est pas finie : elle ne casse pas la série.
    assert result.streak_weeks == 3
    assert result.active_days == 10


def test_semaine_trop_legere_casse_la_serie():
    start = date(2026, 11, 30)
    loads = _loads(start, [50, 0, 50, 0, 50, 0, 0] + [50, 0, 0, 0, 0, 0, 0] + [50, 40, 30, 0])
    assert build_regularity(loads, today=date(2026, 12, 17)).streak_weeks == 1


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _profile(db):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    return profile.id


def _run(db, profile_id, start, pace, provider="coros", km=6):
    """Sortie à allure constante (secondes par km), un point toutes les 5 s."""

    activity = Activity(
        id=uuid4(), athlete_profile_id=profile_id, provider=provider, provider_activity_id=str(uuid4()),
        sport_type="Run", name="Footing", start_at=start, elapsed_time_seconds=int(pace * km), distance_m=km * 1000.0,
    )
    db.add(activity)
    db.flush()
    db.add(ActivityDetail(activity_id=activity.id))
    times = list(range(0, int(pace * km) + 1, 5))
    db.add(ActivityStream(id=uuid4(), activity_id=activity.id, stream_type="time", data=times))
    db.add(ActivityStream(id=uuid4(), activity_id=activity.id, stream_type="distance", data=[t * 1000 / pace for t in times]))
    db.commit()
    return activity


def test_meilleurs_temps_de_l_annee_et_progression(db):
    pid = _profile(db)
    _run(db, pid, datetime(2026, 3, 5, 8), 330)
    best = _run(db, pid, datetime(2026, 5, 5, 8), 300)
    # Copie Intervals de la même sortie, plus rapide par erreur : ignorée.
    _run(db, pid, datetime(2026, 5, 5, 8, 2), 200, provider="intervals")
    # Année précédente : ignorée.
    _run(db, pid, datetime(2025, 5, 5, 8), 250)

    efforts = module.year_best_efforts(db, pid, year=2026, today=date(2026, 6, 20))
    by_label = {item.label: item for item in efforts}
    assert set(by_label) == {"1 km", "5 km"}
    assert by_label["5 km"].duration_seconds == 1500
    assert by_label["5 km"].activity_id == str(best.id)
    assert by_label["5 km"].monthly == (None, None, 1650, 1650, 1500, 1500)


def test_saut_gps_ecarte(db):
    pid = _profile(db)
    _run(db, pid, datetime(2026, 4, 1, 8), 120, km=2)
    assert module.year_best_efforts(db, pid, year=2026, today=date(2026, 6, 1)) == []


def test_resultat_garde_en_memoire(db, monkeypatch):
    pid = _profile(db)
    _run(db, pid, datetime(2026, 4, 1, 8), 300)
    calls = []
    real = module._efforts
    monkeypatch.setattr(module, "_efforts", lambda *args: calls.append(1) or real(*args))
    module.year_best_efforts(db, pid, year=2026, today=date(2026, 6, 1))
    module.year_best_efforts(db, pid, year=2026, today=date(2026, 6, 1))
    assert len(calls) == 1


def test_routes_regularite_et_meilleurs_temps():
    from fastapi.testclient import TestClient
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        pid = _profile(session)
        today = date.today()
        run = _run(session, pid, datetime.combine(today, datetime.min.time()).replace(hour=7), 300)
        run.training_load = 80
        session.commit()

    def _db():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: pid
    try:
        client = TestClient(app)
        regularity = client.get("/api/training-stats/regularity?weeks=4").json()
        assert len(regularity["days"]) == 21 + date.today().weekday() + 1
        assert regularity["days"][0]["day"] == (today - timedelta(days=today.weekday() + 21)).isoformat()
        assert regularity["days"][-1]["level"] > 0
        efforts = client.get("/api/training-stats/best-efforts").json()
        assert efforts["year"] == today.year
        assert [item["label"] for item in efforts["efforts"]] == ["1 km", "5 km"]
        assert efforts["efforts"][1]["provider"] == "coros"
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_totaux_depuis_le_debut():
    from fastapi.testclient import TestClient
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.models.race import Race
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        pid = _profile(session)
        _run(session, pid, datetime(2025, 4, 1, 8), 300, km=10)
        _run(session, pid, datetime(2026, 4, 1, 8), 300, km=5)
        # Même sortie reçue d'Intervals : comptée une fois.
        _run(session, pid, datetime(2026, 4, 1, 8, 1), 300, provider="intervals", km=5)
        for status in ("completed", "abandoned", "planned"):
            session.add(Race(id=uuid4(), athlete_profile_id=pid, name="Course", date=date(2026, 5, 1), location="", race_type="trail", priority="B", distance_km=20.0, status=status))
        session.commit()

    def _db():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: pid
    try:
        totals = TestClient(app).get("/api/training-stats/totals").json()
        assert totals == {"activities": 2, "distance_km": 15.0, "races": 2, "first_activity": "2025-04-01"}
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
