"""Vue d'ensemble de l'administration (``GET /api/admin/overview``).

Comptes (nom, actif, dernière visite, montre reliée ou non) et nombre de
choses à traiter. Jamais de marque, de modèle ni de donnée d'entraînement.
"""

from __future__ import annotations

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import require_admin
from opencoach.database.session import get_db
from opencoach.services.admin_overview import build_overview

router = APIRouter(prefix="/api/admin/overview", tags=["admin"])


class OverviewAccount(BaseModel):
    id: UUID
    name: str
    active: bool
    is_admin: bool
    is_self: bool
    created_on: date
    last_seen_on: date | None
    watch: str


class OverviewResponse(BaseModel):
    accounts: list[OverviewAccount]
    messages_unread: int
    invitation_requests: int
    journal_open: int


@router.get("", response_model=OverviewResponse)
def admin_overview(
    admin_id: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OverviewResponse:
    overview = build_overview(db, admin_id)
    return OverviewResponse(
        accounts=[OverviewAccount(**vars(account)) for account in overview.accounts],
        messages_unread=overview.messages_unread,
        invitation_requests=overview.invitation_requests,
        journal_open=overview.journal_open,
    )
