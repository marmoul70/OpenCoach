"""Objectif sans course : lecture et choix (règles dans planning/training_goal.py)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteProfile, Race
from opencoach.planning.training_goal import (
    GOALS,
    GoalProgress,
    goal_for_week,
    progress,
    start_of_new_goal,
)


class GoalError(ValueError):
    """Objectif inconnu ou pas encore pris en charge."""


@dataclass(frozen=True, slots=True)
class GoalState:
    # Objectif de la semaine en cours (None = jamais choisi).
    current: str | None
    # Objectif choisi qui commence lundi prochain, s'il diffère.
    upcoming: str | None
    started_on: date | None
    progress: GoalProgress | None
    # Prochaine course principale : elle passe devant l'objectif.
    primary_race: Race | None


def _profile(db: Session, athlete_profile_id: UUID) -> AthleteProfile:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        raise GoalError("Profil introuvable.")
    return profile


def next_primary_race(db: Session, athlete_profile_id: UUID, today: date) -> Race | None:
    return db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.priority == "primary",
            Race.status == "planned",
            Race.date >= today,
        )
        .order_by(Race.date)
        .limit(1)
    ).first()


def goal_state(db: Session, athlete_profile_id: UUID, today: date) -> GoalState:
    profile = _profile(db, athlete_profile_id)
    current = goal_for_week(
        profile.training_goal, profile.training_goal_previous, profile.training_goal_started_on, today,
    )
    upcoming = profile.training_goal if profile.training_goal != current else None
    started_on = profile.training_goal_started_on if upcoming is None else None
    return GoalState(
        current=current,
        upcoming=upcoming,
        started_on=started_on,
        progress=progress(current, started_on, today) if current and started_on else None,
        primary_race=next_primary_race(db, athlete_profile_id, today),
    )


def choose_goal(db: Session, athlete_profile_id: UUID, goal: str, today: date) -> GoalState:
    """Enregistre un objectif : la semaine en cours garde le sien."""

    info = GOALS.get(goal)
    if info is None:
        raise GoalError("Objectif inconnu.")
    if not info.available:
        raise GoalError("Cet objectif arrive bientôt.")
    profile = _profile(db, athlete_profile_id)
    current = goal_for_week(
        profile.training_goal, profile.training_goal_previous, profile.training_goal_started_on, today,
    )
    if goal == current:
        # Revenir à l'objectif en cours annule un changement prévu.
        profile.training_goal = goal
        profile.training_goal_previous = None
        if profile.training_goal_started_on is not None and profile.training_goal_started_on > today:
            profile.training_goal_started_on = None
    else:
        profile.training_goal_previous = current
        profile.training_goal = goal
        profile.training_goal_started_on = start_of_new_goal(today, had_goal=current is not None)
    db.commit()
    return goal_state(db, athlete_profile_id, today)


def goal_for_planning(db: Session, athlete_profile_id: UUID, week_start: date) -> str | None:
    """Objectif lu par le moteur pour la semaine qui commence ``week_start``."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return None
    return goal_for_week(
        profile.training_goal, profile.training_goal_previous, profile.training_goal_started_on, week_start,
    )
