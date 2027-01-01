"""Avancement d'une semaine : programme du coach, séances en plus et temps réel."""

from datetime import date, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.weekly_debrief_facts import activity_minutes, split_week_work
from opencoach.database.repositories import (
    SqlActivityRepository,
    SqlTrainingSessionRepository,
)
from opencoach.database.session import get_db
from opencoach.services.week_shape import load_week_shape_note

router = APIRouter(prefix="/api/coach", tags=["coach"])


class WeekProgressResponse(BaseModel):
    week_start: date
    planned_sessions: int
    completed_sessions: int
    # Sorties et séances faites en plus du programme.
    extra_sessions: int
    planned_minutes: int
    # Temps réel de toutes les sorties, séances en plus comprises.
    done_minutes: int
    # Part des séances en plus dans done_minutes : le programme se juge sans elles.
    extra_minutes: int = 0
    # « Comment j'ai construit ta semaine » quand des jours manquent.
    shape_note: str | None = None


@router.get("/weeks/{week_start}/progress", response_model=WeekProgressResponse)
def get_week_progress(
    week_start: date,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> WeekProgressResponse:
    """Mêmes règles que le bilan du dimanche."""

    monday = week_start - timedelta(days=week_start.weekday())
    sunday = monday + timedelta(days=6)
    activities = SqlActivityRepository(db).list_activities_between(
        athlete_profile_id, monday, sunday
    )
    work = split_week_work(
        SqlTrainingSessionRepository(db).list_sessions_between(
            athlete_profile_id, monday, sunday
        ),
        activities,
    )
    return WeekProgressResponse(
        week_start=monday,
        planned_sessions=len(work.prescribed),
        completed_sessions=sum(item.status == "completed" for item in work.prescribed),
        extra_sessions=work.extra_count,
        planned_minutes=sum(item.duration_minutes or 0 for item in work.prescribed),
        done_minutes=round(
            sum(activity_minutes(item) for item in activities) + work.manual_minutes
        ),
        extra_minutes=round(work.extra_minutes),
        shape_note=load_week_shape_note(db, athlete_profile_id, monday),
    )
