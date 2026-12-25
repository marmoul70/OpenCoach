"""Ajout automatique des nouvelles sorties au compteur des chaussures."""

from datetime import datetime
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models.activity import Activity
from opencoach.database.models.activity_equipment_assignment import (
    ActivityEquipmentAssignment,
)
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.shoe import Shoe
from opencoach.database.models.user import User
from opencoach.equipment.auto_assignment import assign_new_activities_to_shoes

REFERENCE = datetime(2026, 12, 6, 12, 0)


@pytest.fixture
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db
    engine.dispose()


@pytest.fixture
def profile(session):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    athlete = AthleteProfile(id=uuid4(), user_id=user.id)
    session.add(athlete)
    session.flush()
    for shoe_id, category in (("trabuco", "trail"), ("nimbus", "road")):
        session.add(
            Shoe(
                id=shoe_id,
                athlete_profile_id=athlete.id,
                model=shoe_id,
                active=True,
                category=category,
                preferred=True,
                distance_km=500.0,
                baseline_distance_km=500.0,
                mileage_reference_at=REFERENCE,
            )
        )
    session.flush()
    return athlete


def _activity(session, profile, *, sport, start, km, provider="coros"):
    activity = Activity(
        id=uuid4(),
        athlete_profile_id=profile.id,
        provider=provider,
        provider_activity_id=str(uuid4()),
        name="Sortie",
        sport_type=sport,
        start_at=start,
        distance_m=km * 1000,
    )
    session.add(activity)
    session.flush()
    return activity


def _km(session, shoe_id):
    return session.get(Shoe, shoe_id).distance_km


def test_nouvelles_sorties_rattachees_a_la_bonne_paire(session, profile):
    _activity(session, profile, sport="Trail", start=datetime(2026, 12, 7, 8), km=20)
    _activity(
        session, profile, sport="Course extérieure",
        start=datetime(2026, 12, 8, 8), km=10,
    )

    assert assign_new_activities_to_shoes(session, profile.id) == 2
    assert _km(session, "trabuco") == pytest.approx(520.0)
    assert _km(session, "nimbus") == pytest.approx(510.0)


def test_historique_deja_saisi_jamais_recompte(session, profile):
    _activity(session, profile, sport="Trail", start=datetime(2026, 12, 5, 8), km=20)

    assert assign_new_activities_to_shoes(session, profile.id) == 0
    assert _km(session, "trabuco") == pytest.approx(500.0)


def test_autres_sports_ignores(session, profile):
    _activity(
        session, profile, sport="Natation piscine",
        start=datetime(2026, 12, 7, 8), km=2,
    )

    assert assign_new_activities_to_shoes(session, profile.id) == 0


def test_idempotent_et_doublon_fournisseur_ignore(session, profile):
    _activity(session, profile, sport="Trail", start=datetime(2026, 12, 7, 8), km=20)
    _activity(
        session, profile, sport="TrailRun",
        start=datetime(2026, 12, 7, 8, 1), km=20, provider="intervals",
    )

    assert assign_new_activities_to_shoes(session, profile.id) == 1
    assert assign_new_activities_to_shoes(session, profile.id) == 0
    assert _km(session, "trabuco") == pytest.approx(520.0)
    assert len(session.scalars(select(ActivityEquipmentAssignment)).all()) == 1


def test_affectation_manuelle_conservee(session, profile):
    activity = _activity(
        session, profile, sport="Trail", start=datetime(2026, 12, 7, 8), km=20,
    )
    session.add(
        ActivityEquipmentAssignment(
            athlete_profile_id=profile.id,
            activity_id=activity.id,
            shoe_id="nimbus",
            distance_km=20.0,
            assignment_source="manual",
        )
    )
    session.flush()

    assert assign_new_activities_to_shoes(session, profile.id) == 0


def test_paire_choisie_pour_la_seance_du_jour(session, profile):
    from datetime import date

    from opencoach.database.models.training_session import TrainingSession

    session.add(
        Shoe(
            id="autre-route", athlete_profile_id=profile.id, model="autre", active=True, category="road",
            preferred=False, distance_km=100.0, baseline_distance_km=100.0, mileage_reference_at=REFERENCE,
        )
    )
    session.add(
        TrainingSession(
            id=uuid4(), athlete_profile_id=profile.id, date=date(2026, 12, 8), type="aerobic_easy", sport_type="Run",
            title="Footing", description="", duration_minutes=45, intensity="easy", status="planned", shoe_id="autre-route",
        )
    )
    session.flush()
    _activity(session, profile, sport="Course extérieure", start=datetime(2026, 12, 8, 8), km=10)
    # Le lendemain, sans paire choisie : la proposition habituelle.
    _activity(session, profile, sport="Course extérieure", start=datetime(2026, 12, 9, 8), km=8)

    assert assign_new_activities_to_shoes(session, profile.id) == 2
    assert _km(session, "autre-route") == pytest.approx(110.0)
    assert _km(session, "nimbus") == pytest.approx(508.0)
