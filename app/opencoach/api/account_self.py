"""Mon compte : télécharger toutes mes données, supprimer mon compte.

Droits d'accès, de portabilité et d'effacement : chaque athlète les exerce
seul, sans passer par l'administrateur.
"""

from __future__ import annotations

import os
import tempfile
from datetime import datetime
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.api.jobs import JobResponse, job_response
from opencoach.authentication import COOKIE_NAME
from opencoach.authentication.dependencies import get_current_user_id
from opencoach.authentication.user_credentials import verify_user_pin
from opencoach.database.models.user import User
from opencoach.database.session import get_db
from opencoach.services import background
from opencoach.services.account_data import delete_account, export_account

router = APIRouter(prefix="/api/account", tags=["account"])


def _cipher():
    try:
        from opencoach.security import SecretCipher

        return SecretCipher.from_env()
    except Exception:  # noqa: BLE001 - sans clé, documents exportés sans leurs fichiers chiffrés
        return None


@router.post("/export", response_model=JobResponse, status_code=202)
def export_my_data(
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> JobResponse:
    """Prépare l'archive ZIP de toutes les données du compte (sans les secrets), en tâche de fond.

    L'écran suit la tâche puis télécharge le fichier (``/api/jobs/{id}/file``).
    """

    factory = background.session_factory(db)
    cipher = _cipher()

    def work(job: background.Job) -> dict:
        handle, name = tempfile.mkstemp(prefix="opencoach-export-", suffix=".zip")
        os.close(handle)
        path = Path(name)
        try:
            with factory() as session:
                export_account(session, user_id, path, cipher=cipher)
        except Exception:
            path.unlink(missing_ok=True)
            raise
        job.file = path
        job.media_type = "application/zip"
        job.filename = f"opencoach-mes-donnees-{datetime.now().strftime('%Y-%m-%d')}.zip"
        return {"size": path.stat().st_size}

    return job_response(background.start("account_export", user_id, work))


class DeleteMyAccountRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    confirm: bool


@router.post("/delete", status_code=204)
def delete_my_account(
    payload: DeleteMyAccountRequest,
    response: Response,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> Response:
    """Supprime définitivement le compte connecté et toutes ses données."""

    if not payload.confirm:
        raise HTTPException(status_code=422, detail="Coche la case pour confirmer la suppression.")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Compte introuvable.")
    if user.pin_hash is None or user.pin_salt is None or not verify_user_pin(
        payload.pin, pin_hash=user.pin_hash, pin_salt=user.pin_salt,
    ):
        raise HTTPException(status_code=401, detail="Code PIN incorrect.")
    if user.is_admin:
        others = db.scalar(select(func.count()).select_from(User).where(User.is_admin.is_(True), User.id != user_id))
        if not others:
            raise HTTPException(
                status_code=409,
                detail="Tu es le seul administrateur : nomme d'abord un autre administrateur dans Administration → Comptes.",
            )
    db.expunge_all()
    delete_account(db, user_id)
    response.status_code = 204
    response.delete_cookie(COOKIE_NAME, path="/", httponly=True, samesite="lax")
    return response


class AcceptTermsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: int


@router.get("/terms")
def get_my_terms(user_id: UUID = Depends(get_current_user_id), db: Session = Depends(get_db)) -> dict:
    """Version des conditions acceptée par le compte, face à la version en cours."""

    from opencoach.services.legal import terms_state

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Compte introuvable.")
    return terms_state(user)


@router.post("/terms")
def accept_my_terms(
    payload: AcceptTermsRequest,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    from opencoach.services.legal import LegalError, accept_terms

    try:
        return accept_terms(db, user_id, payload.version)
    except LegalError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
