"""Invitations : demande publique (page de connexion), gestion par les administrateurs.

Public (sans session) : ``POST /api/invitations/request``, ``GET /api/invitations/{jeton}``.
Admin : ``/api/admin/invitations``.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.api.auth import _client_key
from opencoach.authentication.dependencies import require_admin
from opencoach.database.models import Invitation, InvitationRequest
from opencoach.database.session import get_db
from opencoach.services.invitations import ADMIN_URL as INVITATIONS_URL
from opencoach.services.notification_seen import mark_seen
from opencoach.services.invitations import (
    InvitationError,
    TooManyRequestsError,
    create_invitation,
    decline_request,
    invitation_state,
    request_invitation,
    revoke_invitation,
    valid_invitation,
)

router = APIRouter(prefix="/api/invitations", tags=["invitations"])
admin_router = APIRouter(prefix="/api/admin/invitations", tags=["admin"])


class InvitationAsk(BaseModel):
    model_config = ConfigDict(extra="forbid")
    first_name: str = Field(max_length=100)
    last_name: str = Field(max_length=100)
    email: str = Field(max_length=320)
    message: str | None = Field(default=None, max_length=1000)
    # Champ caché : rempli seulement par les robots.
    website: str | None = Field(default=None, max_length=200)


class InvitationPreview(BaseModel):
    email: str
    first_name: str
    last_name: str
    expires_at: datetime


@router.post("/request", status_code=202)
def ask_invitation(payload: InvitationAsk, request: Request, db: Session = Depends(get_db)) -> dict[str, bool]:
    if payload.website:
        return {"ok": True}
    try:
        request_invitation(
            db, first_name=payload.first_name, last_name=payload.last_name, email=payload.email,
            message=payload.message, ip=_client_key(request),
        )
    except TooManyRequestsError as error:
        raise HTTPException(status_code=429, detail=str(error)) from error
    except InvitationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"ok": True}


@router.get("/{token}", response_model=InvitationPreview)
def preview_invitation(token: str, db: Session = Depends(get_db)) -> InvitationPreview:
    invitation = valid_invitation(db, token)
    if invitation is None:
        raise HTTPException(status_code=404, detail="Cette invitation n'est plus valable : demande-en une nouvelle.")
    return InvitationPreview(
        email=invitation.email, first_name=invitation.first_name, last_name=invitation.last_name,
        expires_at=invitation.expires_at,
    )


class RequestRow(BaseModel):
    id: UUID
    first_name: str
    last_name: str
    email: str
    message: str | None
    status: str
    created_at: datetime


class InvitationRow(BaseModel):
    id: UUID
    email: str
    first_name: str
    last_name: str
    state: str
    created_at: datetime
    expires_at: datetime
    used_at: datetime | None


class AdminInvitations(BaseModel):
    requests: list[RequestRow]
    invitations: list[InvitationRow]


class InvitationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID | None = None
    email: str | None = Field(default=None, max_length=320)
    first_name: str = Field(default="", max_length=100)
    last_name: str = Field(default="", max_length=100)


class InvitationCreated(BaseModel):
    invitation: InvitationRow
    link: str
    mail_sent: bool
    mail_error: str | None


def _row(invitation: Invitation) -> InvitationRow:
    return InvitationRow(
        id=invitation.id, email=invitation.email, first_name=invitation.first_name, last_name=invitation.last_name,
        state=invitation_state(invitation), created_at=invitation.created_at, expires_at=invitation.expires_at,
        used_at=invitation.used_at,
    )


def _base_url(request: Request) -> str:
    # « Host » est réécrit par nginx ; « X-Forwarded-Host » viendrait tel quel
    # du navigateur et pourrait glisser une autre adresse dans l'e-mail envoyé.
    host = request.headers.get("host") or "localhost"
    proto = (request.headers.get("x-forwarded-proto") or request.url.scheme).split(",", 1)[0].strip()
    return f"{proto}://{host.split(',', 1)[0].strip()}"


@admin_router.get("", response_model=AdminInvitations)
def list_invitations(_admin: UUID = Depends(require_admin), db: Session = Depends(get_db)) -> AdminInvitations:
    mark_seen(db, _admin, INVITATIONS_URL)
    requests = db.scalars(select(InvitationRequest).order_by(InvitationRequest.created_at.desc()).limit(200)).all()
    invitations = db.scalars(select(Invitation).order_by(Invitation.created_at.desc()).limit(200)).all()
    return AdminInvitations(
        requests=[RequestRow.model_validate(item, from_attributes=True) for item in requests],
        invitations=[_row(item) for item in invitations],
    )


@admin_router.post("", response_model=InvitationCreated, status_code=201)
def send_invitation(
    payload: InvitationCreate, request: Request, admin_id: UUID = Depends(require_admin), db: Session = Depends(get_db)
) -> InvitationCreated:
    try:
        created = create_invitation(
            db, admin_id=admin_id, email=payload.email or "", first_name=payload.first_name,
            last_name=payload.last_name, request_id=payload.request_id, base_url=_base_url(request),
        )
    except InvitationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return InvitationCreated(
        invitation=_row(created.invitation), link=created.link, mail_sent=created.mail_sent, mail_error=created.mail_error
    )


@admin_router.post("/requests/{request_id}/decline", status_code=204)
def decline(request_id: UUID, admin_id: UUID = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    try:
        decline_request(db, request_id, admin_id)
    except InvitationError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@admin_router.delete("/{invitation_id}", status_code=204)
def revoke(invitation_id: UUID, _admin: UUID = Depends(require_admin), db: Session = Depends(get_db)) -> None:
    try:
        revoke_invitation(db, invitation_id)
    except InvitationError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
