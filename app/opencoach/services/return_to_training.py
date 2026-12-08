"""Lecture et enregistrement de la reprise après blessure ou maladie."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.return_to_training_plan import (
    ReturnEngineSnapshot,
    ReturnEpisode,
    ReturnProgressState,
    episode_is_relevant,
)
from opencoach.database.models import Activity
from opencoach.database.models.athlete_constraint import (
    AthleteConstraint as AthleteConstraintModel,
)
from opencoach.database.models.return_to_training import (
    ReturnToTrainingProgress,
)
from opencoach.services.training_trends import (
    RUNNING_SPORT_TYPES,
    deduplicate_activities,
)


RETURN_KINDS = ("injury", "illness")


def _episode(row: AthleteConstraintModel) -> ReturnEpisode:
    return ReturnEpisode(
        constraint_id=row.id,
        kind=row.constraint_type,
        start_date=row.start_date,
        end_date=row.end_date,
        notes=row.notes,
    )


def _state(row: ReturnToTrainingProgress | None) -> ReturnProgressState | None:
    if row is None:
        return None
    return ReturnProgressState(
        validated_steps=row.validated_steps,
        step_started_on=row.step_started_on,
        setbacks=row.setbacks,
        symptoms_free=row.symptoms_free,
        feels_ready=row.feels_ready,
        clearance_confirmed=row.clearance_confirmed,
        completed_on=row.completed_on,
    )


def _progress_row(
    db: Session,
    athlete_profile_id: UUID,
    constraint_id: UUID,
) -> ReturnToTrainingProgress | None:
    return db.scalar(
        select(ReturnToTrainingProgress).where(
            ReturnToTrainingProgress.athlete_profile_id == athlete_profile_id,
            ReturnToTrainingProgress.constraint_id == constraint_id,
        )
    )


def find_current_episode(
    db: Session,
    *,
    athlete_profile_id: UUID,
    today: date,
) -> tuple[ReturnEpisode, ReturnProgressState | None] | None:
    """Arrêt le plus récent encore utile à afficher (ou None)."""

    rows = db.scalars(
        select(AthleteConstraintModel)
        .where(
            AthleteConstraintModel.athlete_profile_id == athlete_profile_id,
            AthleteConstraintModel.constraint_type.in_(RETURN_KINDS),
            AthleteConstraintModel.start_date <= today,
        )
        .order_by(AthleteConstraintModel.end_date.desc())
        .limit(5)
    ).all()
    for row in rows:
        episode = _episode(row)
        progress = _state(_progress_row(db, athlete_profile_id, row.id))
        if episode_is_relevant(episode, progress, today):
            return episode, progress
    return None


def get_episode(
    db: Session,
    *,
    athlete_profile_id: UUID,
    constraint_id: UUID,
) -> tuple[ReturnEpisode, ReturnProgressState | None] | None:
    row = db.scalar(
        select(AthleteConstraintModel).where(
            AthleteConstraintModel.athlete_profile_id == athlete_profile_id,
            AthleteConstraintModel.id == constraint_id,
            AthleteConstraintModel.constraint_type.in_(RETURN_KINDS),
        )
    )
    if row is None:
        return None
    return _episode(row), _state(_progress_row(db, athlete_profile_id, row.id))


def save_progress(
    db: Session,
    *,
    athlete_profile_id: UUID,
    constraint_id: UUID,
    state: ReturnProgressState,
) -> None:
    row = _progress_row(db, athlete_profile_id, constraint_id)
    if row is None:
        row = ReturnToTrainingProgress(
            athlete_profile_id=athlete_profile_id,
            constraint_id=constraint_id,
            step_started_on=state.step_started_on,
        )
        db.add(row)
    row.validated_steps = state.validated_steps
    row.step_started_on = state.step_started_on
    row.setbacks = state.setbacks
    row.symptoms_free = state.symptoms_free
    row.feels_ready = state.feels_ready
    row.clearance_confirmed = state.clearance_confirmed
    row.completed_on = state.completed_on
    db.commit()


def usual_weekly_minutes(
    db: Session,
    *,
    athlete_profile_id: UUID,
    before: date,
) -> float | None:
    """Minutes de course par semaine sur les 4 semaines avant l'arrêt."""

    start = datetime.combine(before - timedelta(days=28), datetime.min.time())
    end = datetime.combine(before, datetime.min.time())
    activities = db.scalars(
        select(Activity).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.start_at >= start,
            Activity.start_at < end,
            Activity.sport_type.in_(RUNNING_SPORT_TYPES),
        )
    ).all()
    seconds = sum(
        activity.moving_time_seconds or activity.elapsed_time_seconds or 0
        for activity in deduplicate_activities(activities)
    )
    return seconds / 60 / 4 if seconds else None


def load_engine_snapshot(
    db: Session,
    athlete_profile_id: UUID,
    planning_date: date,
) -> ReturnEngineSnapshot | None:
    """Reprise à transmettre au moteur hebdomadaire (ou None)."""

    found = find_current_episode(
        db,
        athlete_profile_id=athlete_profile_id,
        today=planning_date,
    )
    if found is None:
        return None
    episode, progress = found
    return ReturnEngineSnapshot(episode=episode, progress=progress)
