"""Profil → objectif d'entraînement quand aucune course principale n'est prévue."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.planning.training_goal import GOALS
from opencoach.services.pps import paris_today
from opencoach.services.training_goal import GoalError, GoalState, choose_goal, goal_state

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
    options: list[GoalOption]


class GoalInput(BaseModel):
    goal: str


def _response(state: GoalState) -> GoalResponse:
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
        weeks=info.weeks if info else None,
        finished=finished,
        next_goal=next_info.key if next_info else None,
        next_label=next_info.label if next_info else None,
        primary_race=PrimaryRace(id=str(race.id), name=race.name, date=race.date) if race else None,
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
        return _response(goal_state(db, athlete_profile_id, paris_today()))
    except GoalError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.put("", response_model=GoalResponse)
def update_goal(
    payload: GoalInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> GoalResponse:
    try:
        return _response(choose_goal(db, athlete_profile_id, payload.goal, paris_today()))
    except GoalError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
