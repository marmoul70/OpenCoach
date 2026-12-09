"""Remplit le seuil 1 du profil quand il est vide (jamais d'écrasement d'une valeur saisie)."""

from __future__ import annotations

import logging
from collections import Counter
from datetime import date
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, AthleteProfile, PhysiologicalMeasurement
from opencoach.physiology.aerobic_threshold import estimate_aerobic_threshold

logger = logging.getLogger(__name__)

# Seuil lactique de la montre retenu s'il revient sur au moins 5 sorties.
_MINIMUM_ACTIVITIES = 5


def _watch_lactate_threshold(db: Session, athlete_profile_id: UUID) -> int | None:
    values = [
        int(value)
        for value in db.scalars(
            select(Activity.lactate_threshold_heart_rate).where(
                Activity.athlete_profile_id == athlete_profile_id,
                Activity.lactate_threshold_heart_rate.is_not(None),
            )
        )
        if value
    ]
    if not values:
        return None
    value, count = Counter(values).most_common(1)[0]
    return value if count >= _MINIMUM_ACTIVITIES else None


def fill_missing_aerobic_threshold(db: Session, athlete_profile_id: UUID, *, today: date | None = None) -> int | None:
    """Estime et enregistre le seuil 1 s'il manque ; retourne la valeur posée."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None or profile.threshold_heart_rate_1 is not None:
        return None
    lthr = profile.threshold_heart_rate_2 or _watch_lactate_threshold(db, athlete_profile_id)
    estimate = estimate_aerobic_threshold(lthr, profile.heart_rate_zones, profile.resting_heart_rate)
    if estimate is None:
        return None
    value, explanation = estimate
    profile.threshold_heart_rate_1 = value
    db.add(
        PhysiologicalMeasurement(
            athlete_profile_id=athlete_profile_id,
            metric="threshold_heart_rate_1",
            value=float(value),
            measured_at=today or date.today(),
            protocol="estimation",
            source="estimated",
            confidence="low",
            notes=f"Estimé automatiquement : {explanation}. Un test de terrain le précisera.",
        )
    )
    db.commit()
    return value


def fill_missing_aerobic_threshold_safely(db: Session, athlete_profile_id: UUID) -> None:
    """Variante des synchros : n'échoue jamais."""

    try:
        fill_missing_aerobic_threshold(db, athlete_profile_id)
    except Exception:  # noqa: BLE001
        db.rollback()
        logger.exception("Estimation du seuil 1 impossible.")
