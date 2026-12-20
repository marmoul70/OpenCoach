"""Charge prévue recalée sur ce que la montre mesure, famille par famille."""

from datetime import date, datetime
from uuid import uuid4

from opencoach.models import Activity, TrainingSession
from opencoach.training.load_estimation import LoadScale, estimate_prescribed_load
from opencoach.training.load_scale import calibrate_family_corrections


def _pair(day, type_, intensity, minutes, measured):
    activity = Activity(
        id=uuid4(), provider="coros", provider_activity_id=str(uuid4()), name="Course",
        sport_type="Run", start_at=datetime(2026, 12, day, 8), moving_time_seconds=minutes * 60,
        training_load=measured,
    )
    session = TrainingSession(
        id=uuid4(), date=date(2026, 12, day), type=type_, sport_type="Run", title=type_,
        description="", duration_minutes=minutes, intensity=intensity, status="completed",
        activity_id=activity.id,
    )
    return session, activity


def test_corrections_par_famille():
    pairs = [
        _pair(1, "aerobic_easy", "easy", 60, 100.0),
        _pair(2, "aerobic_easy", "easy", 60, 110.0),
        _pair(3, "long_endurance", "easy", 120, 200.0),
        _pair(4, "strength_lower_body", "hard", 20, 18.0),
    ]
    sessions, activities = zip(*pairs)
    corrections = calibrate_family_corrections(sessions, activities, 4.0)
    # 60 min × 0,45 × 4 = 108 estimés : la montre en mesure un peu moins.
    assert corrections["endurance"] == 0.93
    # Une seule séance de renforcement : correction par défaut.
    assert corrections["strength"] == 0.35
    assert "quality" not in corrections


def test_estimation_corrigee():
    scale = LoadScale(4.0, {"strength": 0.35, "endurance": 0.9})
    strength = TrainingSession(
        id=None, date=date(2026, 12, 14), type="strength_lower_body", sport_type="Strength",
        title="Renfo", description="", duration_minutes=20, intensity="hard",
    )
    threshold = TrainingSession(
        id=None, date=date(2026, 12, 17), type="threshold", sport_type="Run",
        title="Seuil", description="", duration_minutes=55, intensity="hard",
    )
    assert estimate_prescribed_load(strength, scale) == round(20 * 0.8 * 4 * 0.35, 2)
    # Pas de correction connue pour la qualité : estimation inchangée.
    assert estimate_prescribed_load(threshold, scale) == 55 * 0.8 * 4
    # Un nombre simple reste accepté partout.
    assert estimate_prescribed_load(threshold, 4.0) == 55 * 0.8 * 4
    assert float(scale) == 4.0
