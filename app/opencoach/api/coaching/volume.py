"""Routes du contrôle de volume hebdomadaire.

Le volume déclaré par l'athlète est un repère. Quand une semaine le
dépasse, l'athlète valide le dépassement ou demande une semaine
réduite : la semaine est alors régénérée, plafonnée au volume déclaré.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
    get_current_user_id,
)
from opencoach.coaching.generation import (
    ExistingTrainingSessionConflictError,
    GeneratePlannedTrainingWeekService,
    WeeklyPlanningContextBuilder,
    WeeklyPlanningContextError,
    WeeklyTrainingGenerationError,
    WeeklyTrainingPersistenceError,
)
from opencoach.coaching.volume_check import (
    WeeklyVolumeStatus,
    build_weekly_volume_status,
    format_volume_overrun_message,
)
from opencoach.database.repositories import (
    ProfileRepositoryError,
    SqlProfileRepository,
    SqlTrainingSessionRepository,
)
from opencoach.database.repositories.sql_weekly_training_plan import (
    SqlWeeklyTrainingPlanRepository,
)
from opencoach.database.session import get_db

from .dependencies import (
    get_generate_planned_training_week_service,
    get_weekly_planning_context_builder,
)


router = APIRouter(
    prefix="/api/coach",
    tags=[
        "coach",
    ],
)


class WeeklyVolumeResponse(BaseModel):
    week_start: date
    week_end: date
    declared_minutes: int | None
    planned_minutes: int
    long_run_minutes: int | None
    overrun_minutes: int
    overrun: bool
    decision: str | None
    requires_decision: bool
    message: str | None


class WeeklyVolumeDecisionRequest(BaseModel):
    decision: Literal["accepted", "reduced"]


def _monday(value: date) -> date:
    return value - timedelta(days=value.weekday())


def _declared_minutes(db: Session, user_id: UUID) -> float | None:
    try:
        profile = SqlProfileRepository(db, user_id).get_profile()
    except ProfileRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de charger le profil.",
        ) from exc
    return profile.training.weekly_duration_minutes


def _volume_status(
    *,
    db: Session,
    athlete_profile_id: UUID,
    week_start: date,
    declared_minutes: float | None,
) -> WeeklyVolumeStatus:
    sessions = SqlTrainingSessionRepository(db).list_sessions_between(
        athlete_profile_id,
        week_start,
        week_start + timedelta(days=6),
    )
    plan = SqlWeeklyTrainingPlanRepository(db).get_plan_for_week(
        athlete_profile_id,
        week_start,
    )
    return build_weekly_volume_status(
        week_start=week_start,
        declared_minutes=declared_minutes,
        sessions=sessions,
        plan=plan,
    )


def _response(status: WeeklyVolumeStatus) -> WeeklyVolumeResponse:
    return WeeklyVolumeResponse(
        week_start=status.week_start,
        week_end=status.week_end,
        declared_minutes=status.declared_minutes,
        planned_minutes=status.planned_minutes,
        long_run_minutes=status.long_run_minutes,
        overrun_minutes=status.overrun_minutes,
        overrun=status.overrun,
        decision=status.decision,
        requires_decision=status.requires_decision,
        message=format_volume_overrun_message(status),
    )


@router.get(
    "/weeks/{week_start}/volume",
    response_model=WeeklyVolumeResponse,
)
def get_weekly_volume(
    week_start: date,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> WeeklyVolumeResponse:
    """Volume prévu de la semaine comparé au volume déclaré."""

    week_start = _monday(week_start)
    return _response(
        _volume_status(
            db=db,
            athlete_profile_id=athlete_profile_id,
            week_start=week_start,
            declared_minutes=_declared_minutes(db, user_id),
        )
    )


@router.post(
    "/weeks/{week_start}/volume",
    response_model=WeeklyVolumeResponse,
)
def decide_weekly_volume(
    week_start: date,
    payload: WeeklyVolumeDecisionRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
    context_builder: WeeklyPlanningContextBuilder = Depends(
        get_weekly_planning_context_builder
    ),
    generation_service: GeneratePlannedTrainingWeekService = Depends(
        get_generate_planned_training_week_service
    ),
) -> WeeklyVolumeResponse:
    """Valide le dépassement ou régénère une semaine réduite."""

    week_start = _monday(week_start)
    today = date.today()
    week_end = week_start + timedelta(days=6)
    if week_end < today:
        raise HTTPException(
            status_code=422,
            detail="Cette semaine est terminée.",
        )

    declared = _declared_minutes(db, user_id)
    if payload.decision == "reduced" and not declared:
        raise HTTPException(
            status_code=422,
            detail=(
                "Renseigne ton volume hebdomadaire dans le profil "
                "pour pouvoir réduire la semaine."
            ),
        )

    plans = SqlWeeklyTrainingPlanRepository(db)
    saved = plans.set_volume_decision(
        athlete_profile_id,
        week_start,
        decision=payload.decision,
        cap_minutes=(
            float(declared)
            if payload.decision == "reduced" and declared
            else None
        ),
    )
    if saved is None:
        raise HTTPException(
            status_code=404,
            detail="Aucun plan pour cette semaine.",
        )

    if payload.decision == "reduced":
        planning_date = max(today, week_start)
        try:
            prepared = context_builder.build(
                athlete_profile_id=athlete_profile_id,
                planning_date=planning_date,
                trajectory_start_date=min(_monday(today), week_start),
            )
            generation_service.execute(
                athlete_profile_id=athlete_profile_id,
                planning_input=prepared.planning_input,
                physiological_reference_date=planning_date,
                sport_disciplines=prepared.sport_disciplines,
                reconcile_from_date=planning_date,
                additional_context=(
                    "Semaine réduite à la demande de l'athlète.",
                ),
            )
        except (
            WeeklyPlanningContextError,
            ExistingTrainingSessionConflictError,
            WeeklyTrainingGenerationError,
            WeeklyTrainingPersistenceError,
            ValueError,
        ) as exc:
            # La semaine n'a pas pu être régénérée : on annule la décision.
            plans.set_volume_decision(
                athlete_profile_id,
                week_start,
                decision=None,
                cap_minutes=None,
            )
            raise HTTPException(
                status_code=409,
                detail=str(exc),
            ) from exc

    return _response(
        _volume_status(
            db=db,
            athlete_profile_id=athlete_profile_id,
            week_start=week_start,
            declared_minutes=declared,
        )
    )
