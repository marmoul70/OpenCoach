"""Routes du volume hebdomadaire.

Le volume déclaré par l'athlète est une moyenne. Quand le temps manque,
l'athlète indique le temps disponible et la semaine est refaite ; le
programme complet peut être remis à tout moment.
"""

from __future__ import annotations

import logging
from datetime import date, timedelta
from typing import Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from pydantic import BaseModel, Field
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
    format_big_week_message,
)
from opencoach.database.repositories import (
    ProfileRepositoryError,
    SqlProfileRepository,
    SqlTrainingSessionRepository,
)
from opencoach.database.repositories.sql_weekly_training_plan import (
    SqlWeeklyTrainingPlanRepository,
)
from opencoach.coaching.generation.persistence import VOLUME_CHANGE
from opencoach.database.session import get_db

from .dependencies import (
    get_generate_planned_training_week_service,
    get_weekly_planning_context_builder,
)

logger = logging.getLogger(__name__)
_ON_WATCH = {"synced", "unknown", "pending"}


router = APIRouter(
    prefix="/api/coach",
    tags=[
        "coach",
    ],
)


# En dessous, il ne reste pas assez de temps pour une séance utile.
_MIN_REMAINING_MINUTES = 30


class WeeklyVolumeResponse(BaseModel):
    week_start: date
    week_end: date
    declared_minutes: int | None
    planned_minutes: int
    long_run_minutes: int | None
    overrun_minutes: int
    overrun: bool
    decision: str | None
    done_minutes: int
    has_plan: bool
    message: str | None


class WeeklyVolumeDecisionRequest(BaseModel):
    # full : programme complet ; reduced : adapté au temps disponible.
    decision: Literal["full", "reduced"]
    available_minutes: int | None = Field(default=None, ge=60, le=1800)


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
        done_minutes=status.done_minutes,
        has_plan=status.has_plan,
        message=format_big_week_message(status),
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
    """Refait la semaine selon le temps disponible, ou en entier."""

    week_start = _monday(week_start)
    today = date.today()
    week_end = week_start + timedelta(days=6)
    if week_end < today:
        raise HTTPException(
            status_code=422,
            detail="Cette semaine est terminée.",
        )

    declared = _declared_minutes(db, user_id)
    available = payload.available_minutes or declared
    if payload.decision == "reduced" and not available:
        raise HTTPException(
            status_code=422,
            detail="Indique le temps que tu as cette semaine.",
        )
    current = _volume_status(
        db=db,
        athlete_profile_id=athlete_profile_id,
        week_start=week_start,
        declared_minutes=declared,
    )
    if (
        payload.decision == "reduced"
        and available - current.done_minutes < _MIN_REMAINING_MINUTES
    ):
        raise HTTPException(
            status_code=422,
            detail="Tu as déjà fait ce temps cette semaine : annule plutôt les séances restantes.",
        )

    plans = SqlWeeklyTrainingPlanRepository(db)
    previous = plans.get_plan_for_week(athlete_profile_id, week_start)
    saved = plans.set_volume_decision(
        athlete_profile_id,
        week_start,
        decision="reduced" if payload.decision == "reduced" else None,
        cap_minutes=(
            float(available) if payload.decision == "reduced" else None
        ),
    )
    if saved is None:
        raise HTTPException(
            status_code=404,
            detail="Aucun plan pour cette semaine.",
        )

    watch_before = _watch_snapshot(db, athlete_profile_id, week_start)
    planning_date = max(today, week_start)
    token = VOLUME_CHANGE.set(True)
    try:
        prepared = context_builder.build(
            athlete_profile_id=athlete_profile_id,
            planning_date=planning_date,
            # Même départ que la clôture du dimanche : même programme.
            trajectory_start_date=week_start,
        )
        generation_service.execute(
            athlete_profile_id=athlete_profile_id,
            planning_input=prepared.planning_input,
            physiological_reference_date=planning_date,
            sport_disciplines=prepared.sport_disciplines,
            reconcile_from_date=planning_date,
            additional_context=(
                "Semaine réduite à la demande de l'athlète."
                if payload.decision == "reduced"
                else "Programme complet remis par l'athlète.",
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
            decision=previous.volume_decision,
            cap_minutes=previous.volume_cap_minutes,
        )
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc
    finally:
        VOLUME_CHANGE.reset(token)

    _refresh_watch(db, athlete_profile_id, week_start, watch_before)

    return _response(
        _volume_status(
            db=db,
            athlete_profile_id=athlete_profile_id,
            week_start=week_start,
            declared_minutes=declared,
        )
    )


def _watch_snapshot(db: Session, athlete_profile_id: UUID, week_start: date) -> dict:
    """Séances déjà sur la montre : ce qu'elles contiennent avant la régénération."""

    sessions = SqlTrainingSessionRepository(db).list_sessions_between(
        athlete_profile_id, week_start, week_start + timedelta(days=6)
    )
    return {
        session.id: (session.date, session.duration_minutes, session.description)
        for session in sessions
        if session.id is not None
        and session.status == "planned"
        and (session.coros_workout_id is not None or session.coros_sync_status in _ON_WATCH)
    }


def _refresh_watch(db: Session, athlete_profile_id: UUID, week_start: date, before: dict) -> None:
    """Renvoie à COROS une séance de la montre dont le contenu a changé."""

    if not before:
        return
    for session in SqlTrainingSessionRepository(db).list_sessions_between(
        athlete_profile_id, week_start, week_start + timedelta(days=6)
    ):
        previous = before.get(session.id)
        if previous is None or session.status != "planned":
            continue
        if previous == (session.date, session.duration_minutes, session.description):
            continue
        try:
            push_to_watch(session.id, athlete_profile_id=athlete_profile_id, db=db)
        except Exception:  # noqa: BLE001 - à renvoyer depuis la page de la séance
            logger.warning("Semaine réduite : séance non mise à jour sur la montre COROS.")


def push_to_watch(session_id: UUID, *, athlete_profile_id: UUID, db: Session) -> None:
    from opencoach.api.coros import CorosWorkoutPushRequest, push_training_session_to_coros

    push_training_session_to_coros(
        session_id, CorosWorkoutPushRequest(), athlete_profile_id=athlete_profile_id, db=db
    )
