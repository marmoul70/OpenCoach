"""Administration → Surveillance : adresses de pulsation vers un service externe."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import require_admin
from opencoach.database.session import get_db
from opencoach.services.monitoring import MonitoringError, masked, save_urls, stored, test_ping, urls

router = APIRouter(prefix="/api/admin/monitoring", tags=["admin"], dependencies=[Depends(require_admin)])


class PulseState(BaseModel):
    url: str | None
    last_at: datetime | None
    error: str | None


class MonitoringResponse(BaseModel):
    heartbeat: PulseState
    backup: PulseState


class MonitoringRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Absent : inchangée ; vide : retirée.
    heartbeat_url: str | None = Field(default=None, max_length=500)
    backup_url: str | None = Field(default=None, max_length=500)


class TestResponse(BaseModel):
    ok: bool
    error: str | None


def _response(db: Session) -> MonitoringResponse:
    row = stored(db)
    current = urls(db)
    return MonitoringResponse(
        heartbeat=PulseState(
            url=masked(current["heartbeat"]), last_at=row.heartbeat_at if row else None,
            error=row.heartbeat_error if row else None,
        ),
        backup=PulseState(
            url=masked(current["backup"]), last_at=row.backup_ping_at if row else None,
            error=row.backup_error if row else None,
        ),
    )


@router.get("", response_model=MonitoringResponse)
def get_monitoring(db: Session = Depends(get_db)) -> MonitoringResponse:
    return _response(db)


@router.put("", response_model=MonitoringResponse)
def put_monitoring(payload: MonitoringRequest, db: Session = Depends(get_db)) -> MonitoringResponse:
    try:
        save_urls(db, heartbeat_url=payload.heartbeat_url, backup_url=payload.backup_url)
    except MonitoringError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return _response(db)


@router.post("/test/{kind}", response_model=TestResponse)
def post_test(kind: str, _admin: UUID = Depends(require_admin), db: Session = Depends(get_db)) -> TestResponse:
    try:
        error = test_ping(db, kind)
    except MonitoringError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return TestResponse(ok=error is None, error=error)
