"""Suivi des tâches de fond lancées par l'écran (export, sauvegarde, copie, e-mail)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from opencoach.authentication.dependencies import get_current_user_id
from opencoach.services import background
from opencoach.services.background import Job

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


class JobResponse(BaseModel):
    id: str
    kind: str
    status: str
    message: str | None = None
    result: dict[str, Any] = {}
    has_file: bool = False


def job_response(job: Job) -> JobResponse:
    return JobResponse(
        id=job.id,
        kind=job.kind,
        status=job.status,
        message=job.message,
        result=job.result,
        has_file=job.status == "done" and job.file is not None,
    )


def _job(job_id: str, user_id: UUID) -> Job:
    job = background.get(job_id, user_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Cette tâche n'existe plus : relance-la.")
    return job


@router.get("/{job_id}", response_model=JobResponse)
def get_job(job_id: str, user_id: UUID = Depends(get_current_user_id)) -> JobResponse:
    return job_response(_job(job_id, user_id))


@router.get("/{job_id}/file")
def download_job_file(job_id: str, user_id: UUID = Depends(get_current_user_id)) -> FileResponse:
    job = _job(job_id, user_id)
    if job.status != "done" or job.file is None or not job.file.is_file():
        raise HTTPException(status_code=404, detail="Le fichier n'est plus disponible : relance la tâche.")
    return FileResponse(job.file, media_type=job.media_type, filename=job.filename or job.file.name)
