"""Journal des problèmes : lecture par l'administrateur, envoi par le navigateur."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_user_id, require_admin
from opencoach.database.models import ProblemReport
from opencoach.database.session import get_db
from opencoach.services.problem_log import Problem, record_problem

router = APIRouter(tags=["problems"])


class BrowserProblem(BaseModel):
    """Erreur survenue dans l'interface."""

    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=1000)
    page: str = Field(default="", max_length=200)
    stack: str = Field(default="", max_length=8000)
    # Appareil : « iPhone, application installée », etc.
    device: str = Field(default="", max_length=200)
    build: str = Field(default="", max_length=60)


class ProblemItem(BaseModel):
    id: UUID
    source: str
    level: str
    title: str
    location: str | None
    detail: str | None
    version: str | None
    occurrences: int
    first_seen_at: datetime
    last_seen_at: datetime
    resolved: bool


class ProblemList(BaseModel):
    open_count: int
    resolved_count: int
    problems: list[ProblemItem]


class ResolutionUpdate(BaseModel):
    resolved: bool


@router.post("/api/problems/browser", status_code=204)
def report_browser_problem(
    payload: BrowserProblem,
    _user_id: UUID = Depends(get_current_user_id),
) -> None:
    lines = [
        f"Appareil : {payload.device}" if payload.device else "",
        f"Version affichée : {payload.build}" if payload.build else "",
        payload.stack,
    ]
    record_problem(
        Problem(
            source="browser",
            level="error",
            title=payload.message,
            # Jamais les paramètres de l'adresse.
            location=payload.page.split("?")[0].split("#")[0] or None,
            detail="\n".join(line for line in lines if line),
        )
    )


@router.get("/api/admin/problems", response_model=ProblemList)
def list_problems(
    status: Literal["open", "resolved"] = "open",
    _admin: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ProblemList:
    is_open = ProblemReport.resolved_at.is_(None)
    open_count = db.scalar(select(func.count()).select_from(ProblemReport).where(is_open)) or 0
    total = db.scalar(select(func.count()).select_from(ProblemReport)) or 0
    rows = db.scalars(
        select(ProblemReport)
        .where(is_open if status == "open" else ~is_open)
        .order_by(ProblemReport.last_seen_at.desc())
    )
    return ProblemList(
        open_count=open_count,
        resolved_count=total - open_count,
        problems=[
            ProblemItem(
                id=row.id,
                source=row.source,
                level=row.level,
                title=row.title,
                location=row.location,
                detail=row.detail,
                version=row.version,
                occurrences=row.occurrences,
                first_seen_at=row.first_seen_at.replace(tzinfo=timezone.utc),
                last_seen_at=row.last_seen_at.replace(tzinfo=timezone.utc),
                resolved=row.resolved_at is not None,
            )
            for row in rows
        ],
    )


@router.post("/api/admin/problems/resolve-all", status_code=204)
def resolve_all_problems(
    _admin: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    db.execute(
        update(ProblemReport)
        .where(ProblemReport.resolved_at.is_(None))
        .values(resolved_at=datetime.now(timezone.utc).replace(tzinfo=None))
    )
    db.commit()


@router.put("/api/admin/problems/{problem_id}", status_code=204)
def set_problem_resolution(
    problem_id: UUID,
    payload: ResolutionUpdate,
    _admin: UUID = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    row = db.get(ProblemReport, problem_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Ce problème n'est plus dans le journal.")
    row.resolved_at = (
        datetime.now(timezone.utc).replace(tzinfo=None) if payload.resolved else None
    )
    db.commit()
