"""Matériel d'une séance sans course (renfo, musculation, souplesse…) : choisi par l'athlète, plusieurs objets possibles."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models.athlete_gear import AthleteGear
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.session import get_db

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])

MAX_ITEMS = 20


class SessionGearResponse(BaseModel):
    gear_ids: list[str]


class SessionGearRequest(BaseModel):
    gear_ids: list[str] = Field(default_factory=list, max_length=MAX_ITEMS)


def _row(db: Session, athlete_profile_id: UUID, session_id: UUID) -> TrainingSessionModel:
    row = db.get(TrainingSessionModel, session_id)
    if row is None or row.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    return row


def _owned(db: Session, athlete_profile_id: UUID, ids: list[str]) -> list[str]:
    """Objets encore à l'athlète, dans l'ordre donné, sans doublon (un objet supprimé disparaît)."""
    parsed: list[UUID] = []
    for value in ids:
        try:
            parsed.append(UUID(value))
        except ValueError:
            continue
    if not parsed:
        return []
    rows = db.scalars(select(AthleteGear.id).where(
        AthleteGear.athlete_profile_id == athlete_profile_id,
        AthleteGear.id.in_(parsed),
    )).all()
    known = {str(value) for value in rows}
    seen: list[str] = []
    for value in ids:
        value = str(UUID(value)) if _is_uuid(value) else value
        if value in known and value not in seen:
            seen.append(value)
    return seen


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
    except ValueError:
        return False
    return True


@router.get("/{session_id}/gear", response_model=SessionGearResponse)
def get_session_gear(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionGearResponse:
    row = _row(db, athlete_profile_id, session_id)
    return SessionGearResponse(gear_ids=_owned(db, athlete_profile_id, list(row.gear_ids or [])))


@router.put("/{session_id}/gear", response_model=SessionGearResponse)
def put_session_gear(
    session_id: UUID,
    payload: SessionGearRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionGearResponse:
    row = _row(db, athlete_profile_id, session_id)
    ids = [value.strip() for value in payload.gear_ids if value.strip()]
    owned = _owned(db, athlete_profile_id, ids)
    if len(owned) != len({str(UUID(value)) if _is_uuid(value) else value for value in ids}):
        raise HTTPException(status_code=404, detail="Matériel introuvable.")
    row.gear_ids = owned or None
    db.commit()
    return SessionGearResponse(gear_ids=owned)
