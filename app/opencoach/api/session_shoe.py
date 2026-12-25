"""Paire d'une séance : proposée par le coach, changée par l'athlète s'il le veut."""

from __future__ import annotations

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.personal_advice import NON_RUNNING_TYPES, proposed_shoe, shoe_is_worn, shoe_reason, suggested_shoe
from opencoach.coaching.personal_advice_context import _shoes as load_shoes
from opencoach.coaching.personal_advice import AthleteAdviceContext
from opencoach.database.models.shoe import Shoe as ShoeModel
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.session import get_db

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])


class ShoeOption(BaseModel):
    id: str
    label: str
    category: str
    distance_km: float
    worn: bool
    last_used_on: date | None


class SessionShoeResponse(BaseModel):
    shoe_id: str | None
    proposed_id: str | None
    chosen: bool
    reason: str | None
    shoes: list[ShoeOption]


class SessionShoeRequest(BaseModel):
    # None = revenir à la paire proposée par le coach.
    shoe_id: str | None = None


def _load(db: Session, athlete_profile_id: UUID, session_id: UUID):
    session = SqlTrainingSessionRepository(db).get_session(athlete_profile_id, session_id)
    row = db.get(TrainingSessionModel, session_id)
    if session is None or row is None or row.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    return session, row


def _response(db: Session, athlete_profile_id: UUID, session, row) -> SessionShoeResponse | None:
    if session.type in NON_RUNNING_TYPES:
        return None
    shoes = load_shoes(db, athlete_profile_id)
    context = AthleteAdviceContext(shoes=shoes, chosen_shoe_id=row.shoe_id)
    current = suggested_shoe(session, context)
    proposed = proposed_shoe(session, shoes)
    return SessionShoeResponse(
        shoe_id=current.id if current else None,
        proposed_id=proposed.id if proposed else None,
        chosen=bool(current and current.id == row.shoe_id),
        reason=shoe_reason(session, current, context) if current else None,
        shoes=[
            ShoeOption(
                id=shoe.id, label=shoe.label, category=shoe.category, distance_km=round(shoe.distance_km, 1),
                worn=shoe_is_worn(shoe), last_used_on=shoe.last_used_on,
            )
            for shoe in sorted(shoes, key=lambda item: (item.category, item.label))
        ],
    )


@router.get("/{session_id}/shoe", response_model=SessionShoeResponse | None)
def get_session_shoe(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionShoeResponse | None:
    session, row = _load(db, athlete_profile_id, session_id)
    return _response(db, athlete_profile_id, session, row)


@router.put("/{session_id}/shoe", response_model=SessionShoeResponse | None)
def put_session_shoe(
    session_id: UUID,
    payload: SessionShoeRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionShoeResponse | None:
    session, row = _load(db, athlete_profile_id, session_id)
    if payload.shoe_id is not None:
        shoe = db.scalar(select(ShoeModel).where(
            ShoeModel.id == payload.shoe_id,
            ShoeModel.athlete_profile_id == athlete_profile_id,
            ShoeModel.active.is_(True),
        ))
        if shoe is None:
            raise HTTPException(status_code=404, detail="Paire introuvable.")
    row.shoe_id = payload.shoe_id
    db.commit()
    return _response(db, athlete_profile_id, session, row)
