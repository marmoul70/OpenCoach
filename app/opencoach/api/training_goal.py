"""Profil → objectif d'entraînement quand aucune course principale n'est prévue."""

from datetime import date
from datetime import date as Day
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.coaching.dependencies import get_current_week_planning_service
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.generation.current_week import CurrentWeekPlanningService
from opencoach.database.session import get_db
from opencoach.planning.training_goal import GOALS, TIME_TRIAL_ROLE, monday
from opencoach.services.pps import paris_today
from opencoach.services.training_goal import (
    ChronoResult,
    GoalError,
    GoalState,
    apply_chrono_vma,
    choose_goal,
    chrono_result,
    goal_state,
)

router = APIRouter(prefix="/api/profile/goal", tags=["profile"])


class GoalOption(BaseModel):
    key: str
    label: str
    summary: str
    weeks: int | None
    available: bool


class PrimaryRace(BaseModel):
    id: str
    name: str
    date: date
    # Chrono créé par l'objectif 5 km / 10 km : l'objectif reste affiché.
    time_trial: bool = False


class TimeTrial(BaseModel):
    id: str
    name: str
    date: date
    distance_km: float
    status: str


class Chrono(BaseModel):
    distance_km: float
    time_minutes: int
    vma: float | None
    current_vma: float | None
    applied: bool


class GoalResponse(BaseModel):
    goal: str | None
    label: str | None
    upcoming: str | None
    upcoming_label: str | None
    started_on: date | None
    week: int | None
    weeks: int | None
    finished: bool
    next_goal: str | None
    next_label: str | None
    primary_race: PrimaryRace | None
    time_trial: TimeTrial | None = None
    time_trial_missing: bool = False
    chrono: Chrono | None = None
    planning_warning: str | None = None
    options: list[GoalOption]


class GoalInput(BaseModel):
    goal: str
    # 5 km / 10 km : date du chrono (par défaut, fin du bloc).
    date: Day | None = None


def _chrono(result: ChronoResult | None) -> Chrono | None:
    if result is None:
        return None
    return Chrono(
        distance_km=result.distance_km, time_minutes=result.time_minutes, vma=result.vma,
        current_vma=result.current_vma, applied=result.applied,
    )


def _response(state: GoalState, db: Session, athlete_profile_id: UUID, *, warning: str | None = None) -> GoalResponse:
    info = GOALS.get(state.current) if state.current else None
    upcoming = GOALS.get(state.upcoming) if state.upcoming else None
    finished = bool(state.progress and state.progress.finished)
    next_info = GOALS.get(info.next_goal) if finished and info and info.next_goal else None
    race = state.primary_race
    return GoalResponse(
        goal=state.current,
        label=info.label if info else None,
        upcoming=state.upcoming,
        upcoming_label=upcoming.label if upcoming else None,
        started_on=state.started_on,
        week=state.progress.week if state.progress else None,
        weeks=state.progress.weeks if state.progress else info.weeks if info else None,
        finished=finished,
        next_goal=next_info.key if next_info else None,
        next_label=next_info.label if next_info else None,
        primary_race=(
            PrimaryRace(id=str(race.id), name=race.name, date=race.date, time_trial=race.race_role == TIME_TRIAL_ROLE)
            if race else None
        ),
        time_trial=(
            TimeTrial(id=str(trial.id), name=trial.name, date=trial.date, distance_km=trial.distance_km, status=trial.status)
            if (trial := state.time_trial) is not None else None
        ),
        time_trial_missing=state.time_trial_missing,
        chrono=_chrono(chrono_result(db, athlete_profile_id, state.time_trial)),
        planning_warning=warning,
        options=[
            GoalOption(key=item.key, label=item.label, summary=item.summary, weeks=item.weeks, available=item.available)
            for item in GOALS.values()
        ],
    )


@router.get("", response_model=GoalResponse)
def read_goal(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> GoalResponse:
    try:
        return _response(goal_state(db, athlete_profile_id, paris_today()), db, athlete_profile_id)
    except GoalError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.put("", response_model=GoalResponse)
def update_goal(
    payload: GoalInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    planning_service: CurrentWeekPlanningService = Depends(get_current_week_planning_service),
) -> GoalResponse:
    from opencoach.api.races import refresh_current_week_for_race

    today = paris_today()
    try:
        state, created = choose_goal(db, athlete_profile_id, payload.goal, today, trial_date=payload.date)
    except GoalError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    warning = None
    # Un chrono qui commence cette semaine (tout premier objectif) la refait,
    # comme une course ajoutée ; sinon la semaine en cours ne bouge pas.
    if created is not None and state.started_on == monday(today):
        warning = refresh_current_week_for_race(
            race=created, athlete_profile_id=athlete_profile_id, planning_service=planning_service,
        )
        state = goal_state(db, athlete_profile_id, today)
    return _response(state, db, athlete_profile_id, warning=warning)


@router.post("/chrono-vma", response_model=GoalResponse)
def apply_chrono(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> GoalResponse:
    """VMA du profil mise à celle du chrono : toujours au toucher de l'athlète."""

    today = paris_today()
    try:
        apply_chrono_vma(db, athlete_profile_id, today)
    except GoalError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return _response(goal_state(db, athlete_profile_id, today), db, athlete_profile_id)
