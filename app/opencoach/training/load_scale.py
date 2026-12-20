"""Échelle de charge propre à l'athlète.

La charge prévue est estimée en minutes × facteur d'intensité
(0,30 à 1,00). La charge mesurée vient de la montre (COROS ou
Intervals), sur une échelle propre au fournisseur : environ deux
points par minute de footing chez COROS. Sans recalage, une séance
facile bien exécutée paraît « quatre fois au-dessus du plan ».

Le facteur est la charge mesurée par minute des sorties de course
récentes (médiane, majoritairement en endurance), rapportée au
facteur de l'intensité facile. Sans historique suffisant, l'échelle
reste neutre.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, timedelta
from statistics import median
from uuid import UUID

from opencoach.equipment.activity_classification import (
    ActivityEquipmentCategory,
    classify_activity,
)
from opencoach.models import Activity, TrainingSession
from opencoach.training.load_estimation import (
    INTENSITY_LOAD_FACTORS,
    LoadScale,
    estimate_prescribed_load,
    session_family,
)

LOAD_SCALE_WINDOW_DAYS = 42

# Corrections par famille : séances du programme faites et associées à une
# sortie des dix dernières semaines, charge mesurée / charge estimée.
CORRECTION_WINDOW_DAYS = 70
CORRECTION_MIN_SAMPLES = {"endurance": 3, "quality": 3, "strength": 2}
_CORRECTION_BOUNDS = (0.2, 1.5)
# La montre compte très peu le renforcement : tant qu'il n'y a pas assez de
# séances faites pour le mesurer, sa charge est ramenée au tiers.
DEFAULT_STRENGTH_CORRECTION = 0.35
MINIMUM_SAMPLES = 5
MINIMUM_MINUTES = 20.0
_SCALE_BOUNDS = (0.5, 8.0)
_RUNNING = frozenset(
    {
        ActivityEquipmentCategory.ROAD_RUNNING,
        ActivityEquipmentCategory.TRAIL_RUNNING,
    }
)


def calibrate_load_scale(activities: Iterable[Activity]) -> float:
    """Calcule le facteur d'échelle à partir des sorties de course."""

    rates = []
    for activity in activities:
        minutes = (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60
        if (
            activity.training_load is None
            or activity.training_load <= 0
            or minutes < MINIMUM_MINUTES
            or classify_activity(activity) not in _RUNNING
        ):
            continue
        rates.append(activity.training_load / minutes)
    if len(rates) < MINIMUM_SAMPLES:
        return 1.0
    scale = median(rates) / INTENSITY_LOAD_FACTORS["easy"]
    low, high = _SCALE_BOUNDS
    return round(min(max(scale, low), high), 2)


def calibrate_family_corrections(
    sessions: Iterable[TrainingSession],
    activities: Iterable[Activity],
    scale: float,
) -> dict[str, float]:
    """Charge mesurée / estimée de chaque famille de séances faites."""

    by_id = {str(activity.id): activity for activity in activities if activity.id is not None}
    ratios: dict[str, list[float]] = {}
    for session in sessions:
        family = session_family(session)
        activity = by_id.get(str(session.activity_id)) if session.activity_id else None
        if family is None or session.status != "completed" or activity is None:
            continue
        measured = activity.training_load
        estimated = estimate_prescribed_load(session, scale)
        if measured is None or measured <= 0 or estimated <= 0:
            continue
        ratios.setdefault(family, []).append(measured / estimated)

    low, high = _CORRECTION_BOUNDS
    corrections = {
        family: round(min(max(median(values), low), high), 2)
        for family, values in ratios.items()
        if len(values) >= CORRECTION_MIN_SAMPLES[family]
    }
    corrections.setdefault("strength", DEFAULT_STRENGTH_CORRECTION)
    return corrections


def athlete_load_scale(
    activity_repository,
    athlete_profile_id: UUID,
    reference_date: date,
    training_session_repository=None,
) -> float:
    """Facteur d'échelle sur les six semaines précédant la date.

    Avec les séances du programme, l'échelle porte aussi une correction par
    famille (``LoadScale``) : un programme fait en entier doit tomber à peu
    près sur la charge que la montre mesure.
    """

    if not hasattr(activity_repository, "list_activities_between"):
        return 1.0
    activities = activity_repository.list_activities_between(
        athlete_profile_id,
        reference_date - timedelta(days=CORRECTION_WINDOW_DAYS),
        reference_date,
    )
    window_start = reference_date - timedelta(days=LOAD_SCALE_WINDOW_DAYS)
    scale = calibrate_load_scale(
        activity for activity in activities if _activity_day(activity) >= window_start
    )
    if training_session_repository is None or scale == 1.0:
        return scale
    sessions = training_session_repository.list_sessions_between(
        athlete_profile_id,
        reference_date - timedelta(days=CORRECTION_WINDOW_DAYS),
        reference_date,
    )
    return LoadScale(scale, calibrate_family_corrections(sessions, activities, scale))


def _activity_day(activity: Activity) -> date:
    moment = activity.start_at_local or activity.start_at
    return moment.date() if moment is not None else date.min


def resolve_load_scale(
    daily_training_load_service,
    athlete_profile_id: UUID,
    reference_date: date,
) -> float:
    """Échelle fournie par le service de charge, neutre sinon."""

    provider = getattr(daily_training_load_service, "load_scale", None)
    if provider is None:
        return 1.0
    return provider(athlete_profile_id, reference_date)
