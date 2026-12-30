"""Données centralisées : une autre montre que COROS (via Intervals.icu) suffit."""

from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

import opencoach.coaching  # noqa: F401  (chargé avant, comme dans l’application)
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import WellnessDaily
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.user import User
from opencoach.integrations.intervals.wellness_mapper import map_intervals_wellness
from opencoach.models import WellnessDay
from opencoach.services import device_status
from opencoach.wellness_aggregation import aggregate_wellness_days

TODAY = date.today()


@pytest.fixture
def db():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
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
    return profile


def test_intervals_garde_recuperation_et_vo2max():
    day = map_intervals_wellness({"id": TODAY.isoformat(), "readiness": 72, "vo2max": 51.5, "restingHR": 48})
    assert day.readiness_percent == 72 and day.vo2max == 51.5
    odd = map_intervals_wellness({"id": TODAY.isoformat(), "readiness": "bien", "vo2max": 0})
    assert odd.readiness_percent is None and odd.vo2max is None


def test_sans_coros_la_montre_lue_par_intervals_suffit(db):
    profile = _profile(db)
    db.add(WellnessDaily(athlete_profile_id=profile.id, provider="intervals", date=TODAY, readiness_percent=64.0, vo2max=52.0))
    db.commit()

    reading = device_status.recovery_reading(db, profile.id, TODAY)
    assert reading is not None and reading.percent == 64
    # Le texte de la forme du jour ne parle pas de COROS quand la mesure vient d'une autre montre.
    assert reading.source == "de ta montre"
    from opencoach.readiness.scoring import _evaluate_coros_recovery

    assert _evaluate_coros_recovery(reading.percent, source=reading.source).reason == "Récupération de ta montre : 64 %."
    assert device_status.recovery_percent(db, profile.id) == 64
    status = device_status.recovery_status(db, profile.id)
    assert status["source"] == device_status.DEVICE_LABEL and status["stale"] is False
    fitness = device_status.fitness_status(db, profile.id)["fitness"]
    assert fitness["vo2max"] == 52.0 and fitness["source"] == device_status.DEVICE_LABEL


def test_une_recuperation_d_hier_ne_decide_pas_du_jour(db):
    profile = _profile(db)
    db.add(WellnessDaily(athlete_profile_id=profile.id, provider="intervals", date=TODAY - timedelta(days=1), readiness_percent=80.0))
    db.commit()
    assert device_status.recovery_reading(db, profile.id, TODAY) is None
    assert device_status.recovery_percent(db, profile.id) is None


def test_forme_et_fatigue_jamais_melangees_entre_fournisseurs():
    old = datetime(2026, 1, 1, tzinfo=timezone.utc)
    fresh = datetime(2026, 1, 2, tzinfo=timezone.utc)
    rows = [
        # COROS a les deux, Intervals n'a qu'une fatigue plus récente (autre échelle).
        WellnessDay(provider="coros", date=TODAY, fitness_ctl=62, fatigue_atl=68, provider_updated_at=old),
        WellnessDay(provider="intervals", date=TODAY, fatigue_atl=20, provider_updated_at=fresh),
    ]
    aggregation = aggregate_wellness_days(rows)
    day = aggregation.days[-1]
    assert (day.fitness_ctl, day.fatigue_atl) == (62, 68)
    assert aggregation.metric_sources[TODAY.isoformat()]["fatigue_atl"] == ("coros",)


def test_forme_d_un_fournisseur_qui_ne_voit_pas_les_sorties_ecartee():
    rows = [
        WellnessDay(provider="coros", date=TODAY, fitness_ctl=65, fatigue_atl=92,
                    provider_updated_at=datetime(2026, 1, 1, tzinfo=timezone.utc)),
        WellnessDay(provider="intervals", date=TODAY, fitness_ctl=2.6, fatigue_atl=0.0001,
                    provider_updated_at=datetime(2026, 1, 2, tzinfo=timezone.utc)),
    ]
    day = aggregate_wellness_days(rows).days[-1]
    assert (day.fitness_ctl, day.fatigue_atl) == (65, 92)
