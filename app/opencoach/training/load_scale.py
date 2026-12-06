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
from opencoach.models import Activity
from opencoach.training.load_estimation import INTENSITY_LOAD_FACTORS

LOAD_SCALE_WINDOW_DAYS = 42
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


def athlete_load_scale(
    activity_repository,
    athlete_profile_id: UUID,
    reference_date: date,
) -> float:
    """Facteur d'échelle sur les six semaines précédant la date."""

    if not hasattr(activity_repository, "list_activities_between"):
        return 1.0
    activities = activity_repository.list_activities_between(
        athlete_profile_id,
        reference_date - timedelta(days=LOAD_SCALE_WINDOW_DAYS),
        reference_date,
    )
    return calibrate_load_scale(activities)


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
