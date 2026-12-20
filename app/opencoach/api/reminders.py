"""Rappels datés de l'athlète : les lister, en créer, les modifier, les supprimer."""

from __future__ import annotations

from datetime import date, datetime, time
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import Reminder
from opencoach.database.session import get_db
from opencoach.services import reminders as service

router = APIRouter(prefix="/api/reminders", tags=["reminders"])


class ReminderPayload(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    remind_on: date
    remind_at: time = service.DEFAULT_TIME
    note: str | None = Field(default=None, max_length=500)
    race_id: UUID | None = None

    def draft(self) -> service.ReminderDraft:
        return service.ReminderDraft(
            title=self.title, remind_on=self.remind_on, remind_at=self.remind_at, note=self.note, race_id=self.race_id
        )


class ReminderResponse(BaseModel):
    id: UUID
    title: str
    note: str | None
    remind_on: date
    remind_at: str  # « HH:MM », heure de Paris
    race_id: UUID | None
    race_name: str | None
    sent: bool
    sent_at: datetime | None


def _response(reminder: Reminder, names: dict[UUID, str]) -> ReminderResponse:
    return ReminderResponse(
        id=reminder.id,
        title=reminder.title,
        note=reminder.note,
        remind_on=reminder.remind_on,
        remind_at=reminder.remind_at.strftime("%H:%M"),
        race_id=reminder.race_id,
        race_name=names.get(reminder.race_id) if reminder.race_id else None,
        sent=reminder.sent_at is not None,
        sent_at=reminder.sent_at,
    )


def _one(db: Session, athlete_profile_id: UUID, reminder: Reminder) -> ReminderResponse:
    ids = {reminder.race_id} if reminder.race_id else set()
    return _response(reminder, service.race_names(db, athlete_profile_id, ids))


@router.get("", response_model=list[ReminderResponse])
def list_reminders(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[ReminderResponse]:
    rows = service.list_reminders(db, athlete_profile_id)
    names = service.race_names(db, athlete_profile_id, {row.race_id for row in rows if row.race_id})
    return [_response(row, names) for row in rows]


@router.post("", response_model=ReminderResponse, status_code=201)
def create_reminder(
    payload: ReminderPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ReminderResponse:
    try:
        reminder = service.create_reminder(db, athlete_profile_id, payload.draft())
    except service.ReminderError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return _one(db, athlete_profile_id, reminder)


@router.put("/{reminder_id}", response_model=ReminderResponse)
def update_reminder(
    reminder_id: UUID,
    payload: ReminderPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ReminderResponse:
    try:
        reminder = service.update_reminder(db, athlete_profile_id, reminder_id, payload.draft())
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except service.ReminderError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return _one(db, athlete_profile_id, reminder)


@router.delete("/{reminder_id}", status_code=204)
def delete_reminder(
    reminder_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    try:
        service.delete_reminder(db, athlete_profile_id, reminder_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return Response(status_code=204)
