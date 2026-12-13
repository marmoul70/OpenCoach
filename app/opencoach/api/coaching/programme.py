"""Routes du bouton « Créer mon programme ».

Le programme arrive d'ordinaire le dimanche soir. Un nouveau compte, ou un
athlète qui revient après une longue pause, le demande ici sans attendre.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching.constraint_impact import blocked_training_dates
from opencoach.coaching.generation import (
    ExistingTrainingSessionConflictError,
    GeneratePlannedTrainingWeekService,
    WeeklyPlanningContextBuilder,
    WeeklyPlanningContextError,
    WeeklyTrainingGenerationError,
    WeeklyTrainingPersistenceError,
)
from opencoach.coaching.programme import (
    missing_profile_settings,
    week_to_create,
)
from opencoach.database.models import AthleteProfile
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.repositories.sql_athlete_constraint import (
    SqlAthleteConstraintRepository,
)
from opencoach.database.repositories.sql_weekly_training_plan import (
    SqlWeeklyTrainingPlanRepository,
)
from opencoach.database.session import get_db

from .dependencies import (
    get_generate_planned_training_week_service,
    get_weekly_planning_context_builder,
)


router = APIRouter(prefix="/api/coach", tags=["coach"])


class ProgrammeResponse(BaseModel):
    # ready : rien à faire ; missing : à créer ; incomplete_profile : réglages
    # manquants ; paused : arrêt déclaré sur toute la semaine.
    status: Literal["ready", "missing", "incomplete_profile", "paused"]
    week_start: date | None = None
    missing_settings: list[str] = []


def _programme(
    db: Session, athlete_profile_id: UUID, today: date
) -> ProgrammeResponse:
    plans = SqlWeeklyTrainingPlanRepository(db)
    sessions = SqlTrainingSessionRepository(db)

    def has_plan(start: date) -> bool:
        return plans.get_plan_for_week(athlete_profile_id, start) is not None

    def has_sessions(start: date) -> bool:
        return bool(
            sessions.list_sessions_between(
                athlete_profile_id, start, start + timedelta(days=6)
            )
        )

    monday = today - timedelta(days=today.weekday())
    if has_plan(monday) and has_sessions(monday):
        return ProgrammeResponse(status="ready", week_start=monday)

    training = db.execute(
        select(
            AthleteProfile.available_days, AthleteProfile.weekly_sessions
        ).where(AthleteProfile.id == athlete_profile_id)
    ).one()
    missing = missing_profile_settings(training)
    if missing:
        return ProgrammeResponse(
            status="incomplete_profile", missing_settings=list(missing)
        )

    week_start = week_to_create(today, training.available_days)
    if has_plan(week_start) and has_sessions(week_start):
        return ProgrammeResponse(status="ready", week_start=week_start)

    blocked = blocked_training_dates(
        tuple(
            SqlAthleteConstraintRepository(db).list_overlapping(
                athlete_profile_id, week_start, week_start + timedelta(days=6)
            )
        ),
        week_start,
    )
    open_days = [
        day
        for day in (
            week_start + timedelta(days=offset)
            for offset in training.available_days
        )
        if day >= today and day not in blocked
    ]
    # Semaine vidée par un arrêt : elle redevient « à créer » s'il est écourté.
    return ProgrammeResponse(
        status="missing" if open_days else "paused", week_start=week_start
    )


@router.get("/programme", response_model=ProgrammeResponse)
def get_programme(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProgrammeResponse:
    """Indique si l'athlète a un programme, sinon ce qui manque."""

    return _programme(db, athlete_profile_id, date.today())


@router.post("/programme", response_model=ProgrammeResponse)
def create_programme(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    context_builder: WeeklyPlanningContextBuilder = Depends(
        get_weekly_planning_context_builder
    ),
    generation_service: GeneratePlannedTrainingWeekService = Depends(
        get_generate_planned_training_week_service
    ),
) -> ProgrammeResponse:
    """Crée la semaine en cours, ou la suivante si elle est trop entamée."""

    today = date.today()
    programme = _programme(db, athlete_profile_id, today)
    if programme.status == "ready":
        return programme
    if programme.status == "incomplete_profile":
        raise HTTPException(
            status_code=422,
            detail=(
                "Renseigne "
                + " et ".join(programme.missing_settings)
                + " dans ton profil sportif."
            ),
        )
    if programme.status == "paused":
        raise HTTPException(
            status_code=409,
            detail="Ton entraînement est en pause sur toute cette semaine.",
        )

    week_start = programme.week_start
    planning_date = max(today, week_start)
    try:
        prepared = context_builder.build(
            athlete_profile_id=athlete_profile_id,
            planning_date=planning_date,
            trajectory_start_date=week_start,
        )
        generation_service.execute(
            athlete_profile_id=athlete_profile_id,
            planning_input=prepared.planning_input,
            physiological_reference_date=planning_date,
            sport_disciplines=prepared.sport_disciplines,
            reconcile_from_date=planning_date,
            additional_context=("Programme créé à la demande de l'athlète.",),
        )
    except (
        WeeklyPlanningContextError,
        ExistingTrainingSessionConflictError,
        WeeklyTrainingGenerationError,
        WeeklyTrainingPersistenceError,
        ValueError,
    ) as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return ProgrammeResponse(status="ready", week_start=week_start)
