"""Phase d'entraînement imposée par les courses de préparation.

Les phases de la saison sont réparties jusqu'à l'objectif principal. Sans
cette règle, une course d'entraînement placée tôt dans la saison serait
préparée avec les séances de la phase de base : volume suffisant, mais aucun
travail spécifique. La phase peut seulement être avancée, jamais reculée.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from opencoach.planning.readiness.race_readiness import (
    is_training_run,
    RaceReadinessGoal,
    estimate_race_duration_minutes,
    peak_long_run_minutes,
    week_start_of,
)
from opencoach.planning.weekly.training_envelope import TrainingPhase

# Course longue : trois semaines de développement, quatre semaines
# spécifiques, puis l'affûtage de la semaine de course seulement : une course
# de préparation ne coûte pas deux semaines légères, le travail continue
# jusqu'à elle et le niveau est gardé entre les courses.
# Course courte : moitié moins, sans affûtage.
_LONG_RACE_MINUTES = 150.0
_LONG_RACE_WEEKS = (4, 7)
_SHORT_RACE_WEEKS = (2, 4)
_TAPER_WEEKS = 0
# Sortie longue récente minimale, rapportée à celle visée pour la course.
_MIN_CAPACITY_SHARE = 0.45

_RANK = {
    TrainingPhase.FOUNDATION: 0,
    TrainingPhase.BASE: 1,
    TrainingPhase.BUILD: 2,
    TrainingPhase.SPECIFIC: 3,
    TrainingPhase.TAPER: 4,
}


@dataclass(frozen=True, slots=True)
class RacePhase:
    """Phase à appliquer aux séances d'une semaine, et la course visée."""

    phase: TrainingPhase
    week_index: int
    race: RaceReadinessGoal


def is_long_race(goal: RaceReadinessGoal) -> bool:
    """Course longue (≥ 2 h 30) : temps visé par l'athlète, sinon barème distance + D+.

    Jamais l'estimation tirée de la forme du moment : elle baisse quand l'athlète
    progresse, et une course proche du seuil passait de longue à courte d'une semaine
    à l'autre, ce qui faisait reculer la phase (développement → base → développement).
    """

    return estimate_race_duration_minutes(replace(goal, expected_minutes=None)) >= _LONG_RACE_MINUTES


def resolve_race_phase(
    *,
    week_start: date,
    planned_phase: TrainingPhase,
    goals: tuple[RaceReadinessGoal, ...],
    capacity_long_run_minutes: float | None = None,
) -> RacePhase | None:
    """Phase avancée pour la prochaine course de préparation, sinon ``None``.

    Après une blessure ou une longue coupure, les sorties longues récentes
    sont trop courtes pour du travail spécifique : on reconstruit d'abord.
    """

    if planned_phase not in _RANK or planned_phase is TrainingPhase.TAPER:
        return None
    week_start = week_start_of(week_start)
    # Une course d'entraînement ne change pas la phase : on la court dans
    # le programme.
    upcoming = [
        goal for goal in goals
        if goal.race_date >= week_start and not is_training_run(goal)
    ]
    if not upcoming:
        return None
    race = min(upcoming, key=lambda goal: goal.race_date)
    if race.primary:
        # L'objectif principal fixe déjà les phases de la saison.
        return None

    weeks_left = (week_start_of(race.race_date) - week_start).days // 7
    long_race = is_long_race(race)
    specific, build = _LONG_RACE_WEEKS if long_race else _SHORT_RACE_WEEKS
    if long_race and weeks_left <= _TAPER_WEEKS:
        phase, first_week = TrainingPhase.TAPER, _TAPER_WEEKS
    elif weeks_left <= specific:
        phase, first_week = TrainingPhase.SPECIFIC, specific
    elif weeks_left <= build:
        phase, first_week = TrainingPhase.BUILD, build
    else:
        return None
    if _RANK[phase] <= _RANK[planned_phase]:
        return None
    if (
        phase is not TrainingPhase.TAPER
        and capacity_long_run_minutes is not None
        and capacity_long_run_minutes
        < peak_long_run_minutes(race) * _MIN_CAPACITY_SHARE
    ):
        return None
    return RacePhase(
        phase=phase,
        week_index=first_week - weeks_left + 1,
        race=race,
    )
