"""Bilan de la semaine du coach (dernière semaine close)."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.api.coaching.dependencies import get_weekly_planning_context_builder
from opencoach.api.coaching.long_run_plan import planned_long_run_peaks
from opencoach.services.weekly_review import load_weekly_review

router = APIRouter(prefix="/api/coach", tags=["coach"])


class ReviewPointResponse(BaseModel):
    title: str
    text: str


class NextWeekSessionResponse(BaseModel):
    day: date
    weekday: str
    text: str


class WeeklyReviewResponse(BaseModel):
    week_start: date
    week_end: date
    # Carte sur Aujourd'hui du dimanche soir au mercredi.
    show_on_today: bool
    headline: str
    summary: str
    chips: list[str]
    progress: list[ReviewPointResponse]
    work: list[ReviewPointResponse]
    body: str | None = None
    next_title: str
    next_label: str
    next_text: str
    next_sessions: list[NextWeekSessionResponse]
    # « Comment j'ai construit ta semaine » quand des jours manquent.
    next_shape_note: str | None = None
    trend: str | None = None
    race_gap: str | None = None


@router.get("/weekly-review", response_model=WeeklyReviewResponse | None)
def get_weekly_review(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    context_builder=Depends(get_weekly_planning_context_builder),
) -> WeeklyReviewResponse | None:
    """Ce que la semaine a apporté, et la suite ; rien avant le premier bilan."""

    review = load_weekly_review(
        db,
        athlete_profile_id,
        today=date.today(),
        planned_peaks=planned_long_run_peaks(athlete_profile_id, context_builder, db),
    )
    if review is None:
        return None
    return WeeklyReviewResponse(
        week_start=review.week_start,
        week_end=review.week_end,
        show_on_today=review.show_on_today,
        headline=review.headline,
        summary=review.summary,
        chips=list(review.chips),
        progress=[ReviewPointResponse(title=p.title, text=p.text) for p in review.progress],
        work=[ReviewPointResponse(title=p.title, text=p.text) for p in review.work],
        body=review.body,
        next_title=review.next_title,
        next_label=review.next_label,
        next_text=review.next_text,
        next_sessions=[
            NextWeekSessionResponse(day=s.day, weekday=s.weekday, text=s.text)
            for s in review.next_sessions
        ],
        next_shape_note=review.next_shape_note,
        trend=review.trend,
        race_gap=review.race_gap,
    )
