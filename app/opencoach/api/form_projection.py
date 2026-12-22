"""Forme prévue jusqu'au jour d'une course."""

from __future__ import annotations

import logging
from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.coach import get_coach_trajectory
from opencoach.api.coaching.dependencies import get_weekly_planning_context_builder
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import Race
from opencoach.database.session import get_db
from opencoach.services.effort_history import race_minutes_estimator
from opencoach.services.form_projection import build_form_projection, next_race

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/training-stats", tags=["training-stats"])


class FormPointResponse(BaseModel):
    day: date
    ctl: float
    atl: float
    tsb: float
    projected: bool


class FormRaceResponse(BaseModel):
    date: date
    name: str


class FormAbsenceResponse(BaseModel):
    start: date
    end: date


class FormProjectionResponse(BaseModel):
    race_id: UUID
    race_name: str
    race_date: date
    primary: bool
    start_day: date
    today: date
    ctl_now: float
    atl_now: float
    tsb_now: float
    ctl_race: float
    atl_race: float
    tsb_race: float
    level: str
    title: str
    text: str
    points: list[FormPointResponse]
    other_races: list[FormRaceResponse]
    absences: list[FormAbsenceResponse]


def _trajectory_minutes(athlete_profile_id, context_builder, db) -> dict[date, float]:
    try:
        trajectory = get_coach_trajectory(
            athlete_profile_id=athlete_profile_id,
            context_builder=context_builder,
            db=db,
        )
    except Exception:  # noqa: BLE001 - la projection garde le temps habituel
        logger.info("Trajectoire indisponible pour la projection de forme.", exc_info=True)
        return {}
    if trajectory is None:
        return {}
    return {
        week.week_start: float(week.target_duration_minutes)
        for week in trajectory.weeks
        if week.target_duration_minutes
    }


@router.get("/form-projection", response_model=FormProjectionResponse | None)
def get_form_projection(
    race_id: UUID | None = Query(default=None),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    context_builder=Depends(get_weekly_planning_context_builder),
    db: Session = Depends(get_db),
) -> FormProjectionResponse | None:
    """Forme de fond, fatigue et fraîcheur prévues jusqu'au matin de la course."""

    today = date.today()
    if race_id is not None:
        race = db.get(Race, race_id)
        if race is None or race.athlete_profile_id != athlete_profile_id:
            raise HTTPException(status_code=404, detail="Course introuvable.")
    else:
        race = next_race(db, athlete_profile_id, today)
    if race is None or race.status != "planned":
        return None
    result = build_form_projection(
        db,
        athlete_profile_id=athlete_profile_id,
        race=race,
        today=today,
        trajectory_minutes=_trajectory_minutes(athlete_profile_id, context_builder, db),
        race_minutes=race_minutes_estimator(db, athlete_profile_id=athlete_profile_id, today=today),
    )
    if result is None:
        return None
    return FormProjectionResponse(
        race_id=result.race_id,
        race_name=result.race_name,
        race_date=result.race_date,
        primary=result.primary,
        start_day=result.start_day,
        today=today,
        ctl_now=round(result.ctl_now, 1),
        atl_now=round(result.atl_now, 1),
        tsb_now=round(result.ctl_now - result.atl_now, 1),
        ctl_race=round(result.ctl_race, 1),
        atl_race=round(result.atl_race, 1),
        tsb_race=round(result.tsb_race, 1),
        level=result.verdict.level,
        title=result.verdict.title,
        text=result.verdict.text,
        points=[
            FormPointResponse(
                day=point.day,
                ctl=round(point.ctl, 1),
                atl=round(point.atl, 1),
                tsb=round(point.tsb, 1),
                projected=point.projected,
            )
            for point in result.points
        ],
        other_races=[FormRaceResponse(date=day, name=name) for day, name in result.other_races],
        absences=[FormAbsenceResponse(start=start, end=end) for start, end in result.absences],
    )
