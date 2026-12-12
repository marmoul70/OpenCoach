"""Routes HTTP de la reprise après blessure ou maladie."""

from __future__ import annotations

from dataclasses import asdict, replace
from datetime import date, timedelta
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching.constraint_planning import (
    AthleteConstraintPlanningService,
)
from opencoach.coaching.return_to_training_plan import (
    ReturnEpisode,
    ReturnProgressState,
    answer_final_check,
    build_return_plan,
    start_progress,
    validate_step,
)
from opencoach.database.repositories import (
    AthleteConstraintRepositoryError,
    SqlAthleteConstraintRepository,
)
from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.models import AthleteConstraint
from opencoach.services.return_to_training import (
    find_current_episode,
    get_episode,
    save_progress,
    usual_weekly_minutes,
)

from .dependencies import get_athlete_constraint_planning_service


router = APIRouter(
    prefix="/api/coach/return-to-training",
    tags=["coach", "return-to-training"],
)


def get_today() -> date:
    return date.today()


class ReturnStepResponse(BaseModel):
    index: int
    title: str
    volume_share: float
    weekly_minutes: int | None
    longest_run_minutes: int | None
    sessions: str
    guidance: list[str]
    state: Literal["done", "current", "locked"]


class ReturnPlanResponse(BaseModel):
    constraint_id: UUID
    kind: Literal["injury", "illness"]
    status: Literal["stopped", "returning", "final_check", "completed"]
    start_date: date
    end_date: date
    disruption_days: int
    usual_weekly_minutes: int | None
    steps: list[ReturnStepResponse]
    current_step: int | None
    can_validate: bool
    validate_from: date | None
    setbacks: int
    requires_clearance: bool
    symptoms_free: bool | None
    feels_ready: bool | None
    clearance_confirmed: bool | None
    completed_on: date | None
    headline: str
    advice: list[str]
    notes: str | None


class ReturnStatusResponse(BaseModel):
    plan: ReturnPlanResponse | None


class DeclarePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["injury", "illness"]
    start_date: date
    expected_end_date: date
    notes: str | None = Field(default=None, max_length=500)


class ExtendPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    end_date: date


class StepPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ok: bool


class FinalCheckPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    symptoms_free: bool
    feels_ready: bool
    clearance_confirmed: bool | None = None


def _response(
    db: Session,
    athlete_profile_id: UUID,
    episode: ReturnEpisode,
    progress: ReturnProgressState | None,
    today: date,
) -> ReturnStatusResponse:
    plan = build_return_plan(
        episode,
        progress,
        today=today,
        usual_weekly_minutes=usual_weekly_minutes(
            db,
            athlete_profile_id=athlete_profile_id,
            before=episode.start_date,
        ),
    )
    return ReturnStatusResponse(
        plan=ReturnPlanResponse(**asdict(plan), notes=episode.notes),
    )


def _load(
    db: Session,
    athlete_profile_id: UUID,
    constraint_id: UUID,
) -> tuple[ReturnEpisode, ReturnProgressState | None]:
    found = get_episode(
        db,
        athlete_profile_id=athlete_profile_id,
        constraint_id=constraint_id,
    )
    if found is None:
        raise HTTPException(status_code=404, detail="Arrêt introuvable.")
    return found


def _cancel_sessions_during_stop(
    db: Session,
    athlete_profile_id: UUID,
    today: date,
    end: date,
) -> None:
    """Annule les séances restées au plan pendant l'arrêt.

    Le recalcul de la semaine ne retire ni les séances envoyées à COROS,
    ni celles que l'athlète a déplacées, ni les semaines suivantes.
    """

    repository = SqlTrainingSessionRepository(db)
    for session in repository.list_sessions_between(athlete_profile_id, today, end):
        if session.status == "planned" and session.activity_id is None and session.type != "rest":
            repository.update_status(athlete_profile_id, session.id, "skipped")


def _save_constraint(
    service: AthleteConstraintPlanningService,
    athlete_profile_id: UUID,
    constraint: AthleteConstraint,
    today: date,
) -> None:
    try:
        service.save(
            athlete_profile_id=athlete_profile_id,
            constraint=constraint,
            reference_date=today,
        )
    except AthleteConstraintRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible d'enregistrer l'arrêt.",
        ) from exc


@router.get("", response_model=ReturnStatusResponse)
def get_return_to_training(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    today: date = Depends(get_today),
) -> ReturnStatusResponse:
    """Arrêt en cours, reprise en cours ou reprise juste terminée."""

    found = find_current_episode(
        db,
        athlete_profile_id=athlete_profile_id,
        today=today,
    )
    if found is None:
        return ReturnStatusResponse(plan=None)
    return _response(db, athlete_profile_id, *found, today)


@router.post("/declare", response_model=ReturnStatusResponse, status_code=201)
def declare_stop(
    payload: DeclarePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    service: AthleteConstraintPlanningService = Depends(
        get_athlete_constraint_planning_service
    ),
    today: date = Depends(get_today),
) -> ReturnStatusResponse:
    """Déclare une blessure ou une maladie : le plan se met en pause."""

    if payload.start_date > today:
        raise HTTPException(status_code=422, detail="L'arrêt ne peut pas commencer plus tard.")
    if payload.expected_end_date < max(payload.start_date, today):
        raise HTTPException(status_code=422, detail="La fin prévue doit être aujourd'hui ou plus tard.")
    constraint = AthleteConstraint(
        id=uuid4(),
        start_date=payload.start_date,
        end_date=payload.expected_end_date,
        constraint_type=payload.kind,
        availability="unavailable",
        running_allowed=False,
        # Une blessure laisse souvent place au vélo ou à la natation.
        cross_training_allowed=payload.kind == "injury",
        notes=payload.notes or None,
    )
    _save_constraint(service, athlete_profile_id, constraint, today)
    _cancel_sessions_during_stop(db, athlete_profile_id, today, constraint.end_date)
    episode, progress = _load(db, athlete_profile_id, constraint.id)
    return _response(db, athlete_profile_id, episode, progress, today)


def _domain_constraint(
    db: Session,
    athlete_profile_id: UUID,
    constraint_id: UUID,
) -> AthleteConstraint:
    constraint = SqlAthleteConstraintRepository(db).get_constraint(
        athlete_profile_id,
        constraint_id,
    )
    if constraint is None:
        raise HTTPException(status_code=404, detail="Arrêt introuvable.")
    return constraint


@router.post("/{constraint_id}/recovered", response_model=ReturnStatusResponse)
def mark_recovered(
    constraint_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    service: AthleteConstraintPlanningService = Depends(
        get_athlete_constraint_planning_service
    ),
    today: date = Depends(get_today),
) -> ReturnStatusResponse:
    """L'athlète se sent rétabli : la reprise commence aujourd'hui."""

    episode, _ = _load(db, athlete_profile_id, constraint_id)
    constraint = _domain_constraint(db, athlete_profile_id, constraint_id)
    end_date = max(episode.start_date, today - timedelta(days=1))
    _save_constraint(
        service,
        athlete_profile_id,
        replace(constraint, end_date=end_date),
        today,
    )
    episode, _ = _load(db, athlete_profile_id, constraint_id)
    progress = start_progress(episode)
    save_progress(
        db,
        athlete_profile_id=athlete_profile_id,
        constraint_id=constraint_id,
        state=progress,
    )
    return _response(db, athlete_profile_id, episode, progress, today)


@router.post("/{constraint_id}/extend", response_model=ReturnStatusResponse)
def extend_stop(
    constraint_id: UUID,
    payload: ExtendPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    service: AthleteConstraintPlanningService = Depends(
        get_athlete_constraint_planning_service
    ),
    today: date = Depends(get_today),
) -> ReturnStatusResponse:
    """Prolonge un arrêt encore en cours."""

    episode, progress = _load(db, athlete_profile_id, constraint_id)
    if payload.end_date < today or payload.end_date < episode.start_date:
        raise HTTPException(status_code=422, detail="La nouvelle fin doit être aujourd'hui ou plus tard.")
    if progress is not None and progress.completed_on is not None:
        raise HTTPException(status_code=409, detail="Cette reprise est terminée.")
    constraint = _domain_constraint(db, athlete_profile_id, constraint_id)
    _save_constraint(
        service,
        athlete_profile_id,
        replace(constraint, end_date=payload.end_date),
        today,
    )
    _cancel_sessions_during_stop(db, athlete_profile_id, today, payload.end_date)
    episode, progress = _load(db, athlete_profile_id, constraint_id)
    return _response(db, athlete_profile_id, episode, progress, today)


@router.post("/{constraint_id}/step", response_model=ReturnStatusResponse)
def record_step(
    constraint_id: UUID,
    payload: StepPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    today: date = Depends(get_today),
) -> ReturnStatusResponse:
    """Palier franchi sans douleur (ok) ou rechute."""

    episode, progress = _load(db, athlete_profile_id, constraint_id)
    try:
        updated = validate_step(
            progress or start_progress(episode),
            episode=episode,
            today=today,
            ok=payload.ok,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    save_progress(
        db,
        athlete_profile_id=athlete_profile_id,
        constraint_id=constraint_id,
        state=updated,
    )
    return _response(db, athlete_profile_id, episode, updated, today)


@router.post("/{constraint_id}/final-check", response_model=ReturnStatusResponse)
def record_final_check(
    constraint_id: UUID,
    payload: FinalCheckPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    today: date = Depends(get_today),
) -> ReturnStatusResponse:
    """Feu vert final : la reprise se termine si tout est confirmé."""

    episode, progress = _load(db, athlete_profile_id, constraint_id)
    try:
        updated = answer_final_check(
            progress or start_progress(episode),
            episode=episode,
            today=today,
            symptoms_free=payload.symptoms_free,
            feels_ready=payload.feels_ready,
            clearance_confirmed=payload.clearance_confirmed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    save_progress(
        db,
        athlete_profile_id=athlete_profile_id,
        constraint_id=constraint_id,
        state=updated,
    )
    return _response(db, athlete_profile_id, episode, updated, today)
