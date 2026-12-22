"""Santé du serveur : état d'ensemble pour l'administrateur, en lecture seule."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import require_admin
from opencoach.database.session import get_db
from opencoach.services.server_health import server_health

router = APIRouter(prefix="/api/admin/health", tags=["admin"], dependencies=[Depends(require_admin)])


@router.get("")
def get_server_health(db: Session = Depends(get_db)) -> dict:
    return server_health(db)
