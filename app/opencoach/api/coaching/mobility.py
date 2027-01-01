"""Séances de souplesse : facultatives, hors charge et hors programme."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.strength_answers import (
    MobilityAnswer,
)
from opencoach.coaching.breathing import STRETCH_BREATH
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.mobility import CHANGE_SECONDS, ROUTINES
from opencoach.database.session import get_db
from opencoach.services.mobility import load_mobility_week, record_mobility

router = APIRouter(prefix="/api/coach/mobility", tags=["coach"])


class MobilityDonePayload(BaseModel):
    routine: str


@router.get("")
def get_mobility(
    week: date | None = None,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> MobilityAnswer:
    """Séances disponibles, propositions et séances faites de la semaine."""

    found = load_mobility_week(db, athlete_profile_id, week_start=week or date.today())
    return {
        "change_seconds": CHANGE_SECONDS,
        "routines": [
            {
                "key": routine.key,
                "name": routine.name,
                "focus": routine.focus,
                "minutes": routine.minutes,
                "exercises": [
                    {
                        "name": item.name,
                        "sets": item.sets,
                        "reps": item.reps,
                        "how": item.how,
                        "avoid": item.avoid,
                        "breath": STRETCH_BREATH,
                    }
                    for item in routine.stretches
                ],
            }
            for routine in ROUTINES
        ],
        "suggestions": [
            {"date": item.day, "routine": item.routine, "reason": item.reason}
            for item in found.suggestions
        ],
        "done": [{"date": day, "routine": key} for day, key in sorted(found.done.items())],
    }


@router.post("/done", status_code=204)
def post_mobility_done(
    payload: MobilityDonePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    try:
        record_mobility(db, athlete_profile_id, routine=payload.routine)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
