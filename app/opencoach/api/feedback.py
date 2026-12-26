"""Messages des athlètes à l'administrateur.

``/api/feedback`` : l'athlète envoie un problème ou une idée et relit ses
messages avec les réponses. ``/api/admin/feedback`` : les administrateurs les
lisent, y répondent et les suppriment.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_user_id, require_admin
from opencoach.database.models import FeedbackMessage
from opencoach.database.session import get_db
from opencoach.services import feedback as service
from opencoach.services.notification_seen import mark_seen

router = APIRouter(prefix="/api/feedback", tags=["feedback"])
admin_router = APIRouter(prefix="/api/admin/feedback", tags=["admin"])


class FeedbackPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["problem", "idea"]
    message: str = Field(min_length=1, max_length=service.MAX_LENGTH)
    page: str | None = Field(default=None, max_length=500)
    app_version: str | None = Field(default=None, max_length=40)


class ReplyPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reply: str = Field(min_length=1, max_length=service.MAX_LENGTH)


class ReadPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    read: bool = True


class FeedbackResponse(BaseModel):
    id: UUID
    kind: str
    message: str
    page: str | None
    created_at: datetime
    reply: str | None
    replied_at: datetime | None


class AdminFeedbackResponse(FeedbackResponse):
    author: str
    app_version: str | None
    read: bool


class AdminFeedbackList(BaseModel):
    unread: int
    messages: list[AdminFeedbackResponse]


def _server_version() -> str | None:
    from opencoach.api.app import _application_version

    version = _application_version()
    return None if version == "inconnue" else version


def _mine(row: FeedbackMessage) -> FeedbackResponse:
    return FeedbackResponse(
        id=row.id, kind=row.kind, message=row.message, page=row.page,
        created_at=row.created_at, reply=row.reply, replied_at=row.replied_at,
    )


def _admin(row: FeedbackMessage, author: str) -> AdminFeedbackResponse:
    return AdminFeedbackResponse(
        **_mine(row).model_dump(), author=author, app_version=row.app_version, read=row.read_at is not None
    )


@router.get("", response_model=list[FeedbackResponse])
def list_my_feedback(
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> list[FeedbackResponse]:
    # Ouvrir « Tes messages » = réponses vues : leur notification s'éteint.
    mark_seen(db, user_id, service.USER_URL)
    return [_mine(row) for row in service.list_mine(db, user_id)]


@router.post("", response_model=FeedbackResponse, status_code=201)
def send_feedback(
    payload: FeedbackPayload,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> FeedbackResponse:
    try:
        row = service.submit(
            db, user_id, kind=payload.kind, message=payload.message, page=payload.page,
            app_version=payload.app_version or _server_version(),
        )
    except service.FeedbackError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _mine(row)


@admin_router.get("", response_model=AdminFeedbackList)
def list_feedback(
    _admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFeedbackList:
    mark_seen(db, _admin_id, service.ADMIN_URL)
    items = service.list_all(db)
    return AdminFeedbackList(
        unread=sum(1 for item in items if item.message.read_at is None),
        messages=[_admin(item.message, item.author) for item in items],
    )


def _found(action):
    try:
        return action()
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except service.FeedbackError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@admin_router.put("/{message_id}/read", response_model=AdminFeedbackResponse)
def mark_feedback_read(
    message_id: UUID,
    payload: ReadPayload,
    _admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFeedbackResponse:
    row = _found(lambda: service.mark_read(db, message_id, payload.read))
    return _admin(row, service.author_name(db, row.user_id))


@admin_router.post("/{message_id}/reply", response_model=AdminFeedbackResponse)
def reply_feedback(
    message_id: UUID,
    payload: ReplyPayload,
    _admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFeedbackResponse:
    row = _found(lambda: service.reply(db, message_id, payload.reply))
    return _admin(row, service.author_name(db, row.user_id))


@admin_router.delete("/{message_id}", status_code=204)
def delete_feedback(
    message_id: UUID,
    _admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    _found(lambda: service.delete(db, message_id))
    return Response(status_code=204)
