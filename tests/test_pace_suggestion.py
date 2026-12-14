"""Allures qui suivent la forme : proposition, jamais de changement automatique."""

from datetime import date, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.coaching.pace_suggestion import suggest_vma
from opencoach.database.base import Base
from opencoach.database.models import (
    AthleteProfile,
    CorosDailyData,
    PhysiologicalMeasurement,
    User,
)
from opencoach.services.pace_suggestion import apply_pace_suggestion, load_pace_suggestion

TODAY = date(2027, 1, 20)


def readings(pace, days=21, until=TODAY):
    return [(until - timedelta(days=index), pace) for index in range(days)]


def suggest(values, vma=15.0, **options):
    return suggest_vma(readings=values, current_vma_kmh=vma, today=TODAY, **options)


def test_progress_lasting_three_weeks_is_proposed() -> None:
    # VMA 15 : seuil programmé à 4:44/km.
    found = suggest(readings(274))
    assert found.faster and found.proposed_vma_kmh == 15.5
    assert "4:34/km" in found.reason and "4:44/km" in found.reason
    threshold = next(pace for pace in found.paces if pace.label == "Seuil")
    assert (threshold.current, threshold.proposed) == (284, 275)


def test_slower_form_is_proposed_too() -> None:
    found = suggest(readings(298))
    assert not found.faster and found.proposed_vma_kmh == 14.3


@pytest.mark.parametrize("values", [
    readings(285),  # même allure
    readings(281),  # écart plus petit que la précision des allures
    readings(274, days=12),  # trop récent
    readings(274)[:15] + readings(283)[15:],  # pas toujours confirmé
    readings(274, until=TODAY - timedelta(days=5)),  # relevés arrêtés
    readings(180),  # donnée fausse
    [],
])
def test_nothing_is_proposed_too_early(values) -> None:
    assert suggest(values) is None


def test_recent_test_wins_over_older_readings() -> None:
    assert suggest(readings(274), vma_measured_at=TODAY - timedelta(days=6)) is None
    assert suggest(readings(274), vma=None) is None


def test_applying_needs_the_current_proposal_and_keeps_history() -> None:
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id, vma=15.0)
        db.add(profile)
        db.flush()
        for day, pace in readings(274):
            db.add(CorosDailyData(
                athlete_profile_id=profile.id, metric_date=day, category="fitness_assessment",
                payload={"threshold_pace_seconds_per_km": pace},
            ))
        db.commit()

        assert load_pace_suggestion(db, profile.id, today=TODAY).proposed_vma_kmh == 15.5
        assert float(db.get(AthleteProfile, profile.id).vma) == 15.0
        assert not apply_pace_suggestion(db, profile.id, vma_kmh=17.0, today=TODAY)
        assert apply_pace_suggestion(db, profile.id, vma_kmh=15.5, today=TODAY)
        assert float(db.get(AthleteProfile, profile.id).vma) == 15.5
        assert db.scalar(select(PhysiologicalMeasurement)).source == "device"
        assert load_pace_suggestion(db, profile.id, today=TODAY) is None
    engine.dispose()
