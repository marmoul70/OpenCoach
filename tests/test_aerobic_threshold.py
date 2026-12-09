from datetime import date, datetime
from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.physiology.aerobic_threshold import estimate_aerobic_threshold
from opencoach.physiology.threshold_suggestion import suggest_threshold

ZONES = {"z1": {"max_bpm": 144}, "z2": {"max_bpm": 153}, "z3": {"max_bpm": 162}, "z4": {"max_bpm": 170}, "z5": {"max_bpm": 190}}


def test_no_suggestion_when_zones_already_match_threshold():
    # Seuil 172 et zones déjà calées dessus (Z4 = 99 % = 170) : rien à proposer.
    assert suggest_threshold(
        measured_thresholds=[172] * 16, current_threshold_bpm=172, current_zones=ZONES, max_heart_rate=190,
    ) is None
    low_zones = {**ZONES, "z4": {"max_bpm": 160}}
    suggestion = suggest_threshold(
        measured_thresholds=[172] * 16, current_threshold_bpm=172, current_zones=low_zones, max_heart_rate=190,
    )
    assert suggestion is not None and suggestion.proposed_zone_max_bpm["z4"] == 170


def test_aerobic_threshold_estimate():
    assert estimate_aerobic_threshold(172, ZONES, 60) == (153, "haut de ta zone 2 (153 bpm), seuil lactique 172 bpm")
    assert estimate_aerobic_threshold(172, None, 60)[0] == 153
    assert estimate_aerobic_threshold(172, {"z2": {"max_bpm": 171}}, 60)[0] == 153
    assert estimate_aerobic_threshold(None, ZONES, 60) is None


def test_fill_missing_aerobic_threshold_records_estimate_once():
    from opencoach.database.base import Base
    from opencoach.database.models import Activity, AthleteProfile, PhysiologicalMeasurement, User
    from opencoach.services.aerobic_threshold import fill_missing_aerobic_threshold

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id, resting_heart_rate=60)
        db.add(profile)
        db.flush()
        for index in range(6):
            db.add(Activity(
                athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(index), name="Sortie",
                sport_type="Course extérieure", start_at=datetime(2026, 12, 1 + index, 8), lactate_threshold_heart_rate=172,
            ))
        db.commit()

        assert fill_missing_aerobic_threshold(db, profile.id, today=date(2026, 12, 9)) == 153
        assert db.get(AthleteProfile, profile.id).threshold_heart_rate_1 == 153
        measurement = db.scalar(select(PhysiologicalMeasurement))
        assert measurement.source == "estimated" and measurement.value == 153
        # Valeur présente (estimée ou saisie) : jamais réécrite.
        db.get(AthleteProfile, profile.id).threshold_heart_rate_1 = 150
        db.commit()
        assert fill_missing_aerobic_threshold(db, profile.id) is None
        assert db.get(AthleteProfile, profile.id).threshold_heart_rate_1 == 150
    engine.dispose()
