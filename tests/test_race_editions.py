"""Édition précédente d'une course."""

from datetime import date
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.planning.race_editions import (
    EditionRace,
    compare_editions,
    find_previous_edition,
    normalize_race_name,
)


def _race(name, day, *, status="completed", km=21.0, dplus=900.0, time=None, target=None, ranking=None):
    return EditionRace(
        id=uuid4(), name=name, date=day, status=status, distance_km=km, elevation_gain_m=dplus,
        target_time_minutes=target, time_minutes=time, ranking=ranking,
    )


def test_nom_sans_annee_ni_edition():
    assert normalize_race_name("Trail des Monts 2027 – 10e édition") == "trail des monts"
    assert normalize_race_name("TRAIL DES MONTS (2026)") == "trail des monts"


def test_retrouve_la_derniere_edition_courue():
    current = _race("Trail des Monts 2027", date(2027, 6, 5), status="planned", target=150)
    old = _race("Trail des Monts 2025", date(2025, 6, 7), time=170)
    last = _race("Trail des monts", date(2026, 6, 6), time=162, ranking=45)
    other = _race("Trail des Monts", date(2026, 9, 1), km=60)  # autre format
    planned_past = _race("Trail des Monts", date(2026, 1, 1), status="not_participated")

    assert find_previous_edition(current, [old, last, other, planned_past]) == last
    assert find_previous_edition(current, [_race("Autre trail", date(2026, 6, 6))]) is None


def test_comparaison_objectif_meme_parcours():
    current = _race("Trail", date(2027, 6, 5), status="planned", target=150)
    previous = _race("Trail", date(2026, 6, 6), time=162, ranking=45)

    lines = compare_editions(current, previous).lines
    assert lines[0] == "Édition 2026 : 2 h 42 (45e), soit 7:43 /km."
    assert lines[-1] == "Ton objectif : 2 h 30, soit 12 min de mieux."


def test_parcours_modifie_compare_a_allure_egale():
    current = _race("Trail", date(2027, 6, 5), status="completed", km=22.0, dplus=1000, time=168)
    previous = _race("Trail", date(2026, 6, 6), km=20.0, dplus=900, time=160)

    lines = compare_editions(current, previous).lines
    assert lines[1].startswith("Parcours modifié : 22 km contre 20, 1000 m D+ contre 900")
    # 160 min sur 20 km → 176 min sur 22 km : 8 min de mieux.
    assert lines[-1] == "Cette année : 2 h 48, soit 8 min de mieux à allure égale."


def test_abandon_precedent():
    current = _race("Trail", date(2027, 6, 5), status="planned", target=150)
    previous = _race("Trail", date(2026, 6, 6), status="abandoned")
    assert compare_editions(current, previous).lines == (
        "Édition 2026 : abandon. Cette année, l'objectif est d'abord de finir.",
    )


def test_api_edition_precedente():
    from opencoach.api.app import create_app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database import models  # noqa: F401
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User
    from opencoach.database.repositories import SqlRaceRepository
    from opencoach.database.session import get_db
    from opencoach.models import Race

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine, expire_on_commit=False)()
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.commit()
    repository = SqlRaceRepository(db)

    def save(name, day, **kwargs):
        return repository.save_race(profile.id, Race(
            id=None, date=day, name=name, location="Montclair", race_type="trail", priority="primary",
            distance_km=21.0, elevation_gain_m=900.0, **kwargs,
        ))

    save("Trail des Monts 2026", date(2026, 6, 6), status="completed", actual_time_minutes=162, ranking=45)
    current = save("Trail des Monts 2027", date(2027, 6, 5), status="planned", target_time_minutes=150)
    lonely = save("Ultra du Sud", date(2027, 8, 1), status="planned")

    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
    client = TestClient(app)
    try:
        payload = client.get(f"/api/races/{current.id}/previous-edition").json()
        assert payload["previous"]["time_minutes"] == 162
        assert payload["lines"][-1] == "Ton objectif : 2 h 30, soit 12 min de mieux."
        assert client.get(f"/api/races/{lonely.id}/previous-edition").json() == {"previous": None, "lines": []}
    finally:
        db.close()
        engine.dispose()
