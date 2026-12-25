"""Confidentialité et conditions : page publique, réglage de l'administrateur."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import require_admin
from opencoach.database.session import get_db
from opencoach.services.legal import LegalError, legal_info, save_legal_info

router = APIRouter(tags=["legal"])


@router.get("/api/legal")
def get_legal(db: Session = Depends(get_db)) -> dict:
    """Public : nom et contact du responsable, version des textes."""

    return legal_info(db)


class LegalSettingsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    controller_name: str = Field(max_length=200)
    contact_email: str = Field(max_length=300)


@router.get("/api/admin/legal")
def get_admin_legal(_: UUID = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return legal_info(db)


@router.put("/api/admin/legal")
def put_admin_legal(
    payload: LegalSettingsRequest,
    _: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return save_legal_info(db, controller_name=payload.controller_name, contact_email=payload.contact_email)
    except LegalError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
