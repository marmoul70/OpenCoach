"""Dénivelé de la semaine en préparation trail.

Un coach de trail suit le D+ de la semaine, pas seulement celui de la
sortie longue : il monte vers le ratio de la course (mètres de D+ par minute
de course) au fil des phases. La sortie longue en prend sa part ; le reste
va aux footings, sur sentier vallonné, sans les rendre durs.

Règles pures, sans base ni réseau.
"""

from __future__ import annotations

from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
    estimate_race_duration_minutes,
)
from opencoach.planning.weekly.training_envelope import TrainingPhase

# Part du ratio de la course visée chaque semaine de travail.
PHASE_SHARE = {
    TrainingPhase.BASE: 0.50,
    TrainingPhase.BUILD: 0.70,
    TrainingPhase.SPECIFIC: 0.90,
}
# Semaine allégée : la moitié, pour garder l'habitude sans fatiguer.
LIGHT_WEEK_SHARE = 0.50
# Un footing reste facile : 3,5 m de D+ par minute au plus (≈ 200 m/h).
EASY_RUN_MAX_M_PER_MINUTE = 3.5
# Séance de côte : D+ habituel, déjà compté dans la semaine.
HILL_SESSION_ELEVATION_M = 250.0
# En dessous, on ne demande rien de particulier.
MIN_EASY_RUN_ELEVATION_M = 50.0


def weekly_elevation_target(
    goal: RaceReadinessGoal,
    *,
    running_minutes: float,
    phase: TrainingPhase,
    light_week: bool,
) -> float | None:
    """D+ visé pour la semaine, arrondi à 50 m ; None hors trail."""

    if not goal.elevation_gain_m or running_minutes <= 0:
        return None
    share = LIGHT_WEEK_SHARE if light_week else PHASE_SHARE.get(phase)
    if share is None:
        return None
    ratio = goal.elevation_gain_m / estimate_race_duration_minutes(goal)
    return float(int(round(ratio * running_minutes * share / 50.0)) * 50)


def easy_run_elevation(
    *,
    weekly_target_m: float | None,
    long_run_elevation_m: float | None,
    hill_sessions: int,
    easy_runs_minutes: tuple[float, ...],
) -> float | None:
    """D+ de chaque footing pour atteindre le total de la semaine."""

    if not weekly_target_m or not easy_runs_minutes:
        return None
    remaining = (
        weekly_target_m
        - (long_run_elevation_m or 0.0)
        - hill_sessions * HILL_SESSION_ELEVATION_M
    )
    if remaining <= 0:
        return None
    shortest = min(easy_runs_minutes)
    per_run = min(
        remaining / len(easy_runs_minutes),
        shortest * EASY_RUN_MAX_M_PER_MINUTE,
    )
    rounded = float(int(round(per_run / 50.0)) * 50)
    return rounded if rounded >= MIN_EASY_RUN_ELEVATION_M else None
