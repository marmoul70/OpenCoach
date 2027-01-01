"""Priorité du bloc en cours et bilan du bloc passé."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.services.training_focus import load_block_review, load_focus_status

router = APIRouter(prefix="/api/coach", tags=["coach"])


class TrainingFocusResponse(BaseModel):
    # climb, descent, endurance, threshold, vma, balanced ou unknown.
    key: str
    label: str | None
    reason: str | None
    effect: str | None
    race_name: str
    race_day: date
    applies_from: date


class BlockItemResponse(BaseModel):
    key: str
    label: str
    # better, stable ou worse.
    trend: str
    text: str


class BlockReviewResponse(BaseModel):
    start: date
    end: date
    weeks: int
    show_on_today: bool
    headline: str
    summary: str
    items: list[BlockItemResponse]
    next_title: str
    next_text: str


class TrainingBlockResponse(BaseModel):
    focus: TrainingFocusResponse | None
    review: BlockReviewResponse | None


@router.get("/training-block", response_model=TrainingBlockResponse)
def get_training_block(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> TrainingBlockResponse:
    """Ce qui limite l'athlète pour sa prochaine course, et ce qu'a donné le dernier bloc."""

    today = date.today()
    focus = load_focus_status(db, athlete_profile_id, today=today)
    review = load_block_review(db, athlete_profile_id, today=today, focus=focus)
    return TrainingBlockResponse(
        focus=(
            TrainingFocusResponse.model_validate(focus, from_attributes=True) if focus is not None else None
        ),
        review=(
            BlockReviewResponse.model_validate(
                {name: getattr(review, name) for name in BlockReviewResponse.model_fields}, from_attributes=True
            )
            if review is not None
            else None
        ),
    )
