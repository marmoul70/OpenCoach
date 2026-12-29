from __future__ import annotations

import json
import logging
import os
import signal

from datetime import date, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Request,
)
from fastapi.responses import (
    FileResponse,
    Response,
)
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from opencoach.backup import (
    BackupInfo,
    BackupRestoreService,
    BackupService,
)
from opencoach.coaching.programme import missing_profile_settings
from opencoach.database.session import (
    PROJECT_ROOT,
    SessionLocal,
    engine,
    get_db,
)
from opencoach.api.jobs import JobResponse, job_response
from opencoach.authentication.dependencies import get_current_user_id, require_admin
from opencoach.services import background
from opencoach.database.models.user import User
from opencoach.database.models.athlete_profile import AthleteProfile as AthleteProfileModel
from opencoach.database.repositories.sql_profile import SqlProfileRepository
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.api.coaching.dependencies import (
    build_weekly_planning_services_for_user,
)
from sqlalchemy import select


router = APIRouter(
    prefix="/api/backups",
    tags=[
        "backups",
    ],
)


logger = logging.getLogger(__name__)


STATUS_PATH = (
    PROJECT_ROOT
    / "data"
    / "backups"
    / "backup-status.json"
)


class BackupResponse(BaseModel):
    filename: str
    created_at: datetime
    size_bytes: int


class BackupStatusResponse(BaseModel):
    status: Literal[
        "success",
        "failed",
        "unknown",
    ]

    executed_at: datetime | None
    filename: str | None
    error: str | None


class BackupRestoreResponse(BaseModel):
    restored: bool
    safety_backup_filename: str
    imported_revision: str
    environment_restored: bool = False
    planning_status: Literal[
        "generated",
        "already_present",
        "skipped",
        "failed",
    ] = "skipped"
    planning_session_count: int = 0
    planning_message: str | None = None


def _restart_backend_after_response() -> None:
    os.kill(os.getpid(), signal.SIGTERM)


def _service() -> BackupService:
    return BackupService()


def _restore_service() -> BackupRestoreService:
    return BackupRestoreService(
        backup_service=_service()
    )


def _planning_profile_skip_reason(training) -> str | None:
    """Vérifie les deux paramètres indispensables au placement hebdomadaire."""
    if missing_profile_settings(training):
        return (
            "Planning non généré : renseigne le nombre de séances hebdomadaires "
            "et au moins un jour d'entraînement valide dans le profil."
        )
    return None


def _restore_training_planning(
    request: Request,
) -> tuple[
    Literal["generated", "already_present", "skipped", "failed"],
    int,
    str,
]:
    """Reconstruit les semaines absentes après restauration, si le profil le permet.

    La restauration des données reste acquise même si le profil ne permet
    pas de planifier ou si le moteur de génération rencontre une erreur.
    """
    db = SessionLocal()
    try:
        raw_user_id = getattr(request.state, "user_id", None)
        user_id = None
        if raw_user_id:
            try:
                candidate = UUID(str(raw_user_id))
                if db.scalar(
                    select(AthleteProfileModel.id).where(
                        AthleteProfileModel.user_id == candidate
                    )
                ) is not None:
                    user_id = candidate
            except (TypeError, ValueError):
                user_id = None

        if user_id is None:
            restored_user_ids = set(
                db.scalars(
                    select(AthleteProfileModel.user_id)
                ).all()
            )
            if len(restored_user_ids) != 1:
                return (
                    "skipped",
                    0,
                    "Planning non généré : impossible d'identifier un profil athlète unique.",
                )
            user_id = next(iter(restored_user_ids))

        profile_id = db.scalar(
            select(AthleteProfileModel.id).where(
                AthleteProfileModel.user_id == user_id
            )
        )
        if profile_id is None:
            return (
                "skipped",
                0,
                "Planning non généré : aucun profil athlète n'est présent dans la sauvegarde.",
            )

        profile = SqlProfileRepository(db, user_id).get_profile()
        training = profile.training
        skip_reason = _planning_profile_skip_reason(training)
        if skip_reason is not None:
            return ("skipped", 0, skip_reason)

        context_builder, generation_service = (
            build_weekly_planning_services_for_user(
                db=db,
                user_id=user_id,
            )
        )
        training_repository = SqlTrainingSessionRepository(db)

        today = date.today()
        current_monday = today - timedelta(days=today.weekday())
        target_weeks = (
            current_monday,
            current_monday + timedelta(days=7),
        )

        generated_count = 0
        already_planned_weeks = 0

        for week_start in target_weeks:
            week_end = week_start + timedelta(days=6)
            existing_sessions = training_repository.list_sessions_between(
                profile_id,
                week_start,
                week_end,
            )
            if any(
                session.status == "planned"
                for session in existing_sessions
            ):
                already_planned_weeks += 1
                continue

            planning_date = max(today, week_start)
            prepared = context_builder.build(
                athlete_profile_id=profile_id,
                planning_date=planning_date,
                trajectory_start_date=current_monday,
            )
            result = generation_service.execute(
                athlete_profile_id=profile_id,
                planning_input=prepared.planning_input,
                physiological_reference_date=planning_date,
                sport_disciplines=prepared.sport_disciplines,
                reconcile_from_date=planning_date,
                additional_context=(
                    "Planning reconstruit automatiquement après restauration d'une sauvegarde.",
                ),
            )
            generated_count += result.session_count

        if generated_count:
            return (
                "generated",
                generated_count,
                f"Planning reconstruit après restauration : {generated_count} séance(s) créée(s) sur les deux semaines à venir.",
            )
        if already_planned_weeks:
            return (
                "already_present",
                0,
                "Aucune reconstruction nécessaire : des séances planifiées sont déjà présentes dans la période contrôlée.",
            )
        return (
            "skipped",
            0,
            "Le profil est complet, mais le moteur n'a proposé aucune séance sur les deux semaines contrôlées.",
        )

    except Exception:
        logger.exception(
            "La sauvegarde a été restaurée, mais la reconstruction du planning a échoué."
        )
        return (
            "failed",
            0,
            "La sauvegarde est restaurée, mais la reconstruction du planning a échoué. Consulte les journaux du backend.",
        )
    finally:
        db.close()


def _session_user_uuid(
    request: Request,
) -> UUID:
    try:
        return UUID(str(request.state.user_id))
    except (AttributeError, ValueError) as exc:
        raise HTTPException(
            status_code=401,
            detail="Session utilisateur invalide.",
        ) from exc


def _to_response(
    backup: BackupInfo,
) -> BackupResponse:
    return BackupResponse(
        filename=backup.filename,
        created_at=backup.created_at,
        size_bytes=backup.size_bytes,
    )


@router.get(
    "",
    response_model=list[BackupResponse],
    dependencies=[Depends(require_admin)],
)
def list_backups() -> list[BackupResponse]:
    service = _service()

    return [
        _to_response(
            backup
        )
        for backup
        in service.list_backups()
    ]


@router.post(
    "",
    response_model=JobResponse,
    status_code=202,
    dependencies=[Depends(require_admin)],
)
def create_backup(user_id: UUID = Depends(get_current_user_id)) -> JobResponse:
    """Crée une sauvegarde en tâche de fond ; l'écran suit la tâche."""

    service = _service()

    def work(_job: background.Job) -> dict:
        try:
            backup = service.create_backup()
        except (FileNotFoundError, RuntimeError) as exc:
            raise background.JobError(str(exc)) from exc
        return _to_response(backup).model_dump(mode="json")

    return job_response(background.start("backup", user_id, work))


class BackupExportPayload(BaseModel):
    mode: Literal["smb", "folder"]
    enabled: bool = True
    smb_host: str | None = Field(default=None, max_length=255)
    smb_share: str | None = Field(default=None, max_length=255)
    smb_path: str | None = Field(default=None, max_length=500)
    smb_username: str | None = Field(default=None, max_length=255)
    # Vide : mot de passe enregistré gardé (même NAS, même identifiant).
    password: str | None = Field(default=None, max_length=500)
    folder_path: str | None = Field(default=None, max_length=500)
    retention_days: int = 30

    def draft(self):
        from opencoach.services.backup_export_settings import ExportDraft

        return ExportDraft(**self.model_dump())


def _export_state(db: Session) -> dict:
    from opencoach.backup.export import read_export_status
    from opencoach.services.backup_export_settings import load_destination, stored_settings

    stored = stored_settings(db)
    destination = load_destination(db)
    settings = None
    if stored is not None:
        settings = {
            "mode": stored.mode,
            "enabled": stored.enabled,
            "smb_host": stored.smb_host,
            "smb_share": stored.smb_share,
            "smb_path": (stored.smb_path or "").replace("\\", "/") or None,
            "smb_username": stored.smb_username,
            "has_password": stored.encrypted_password is not None,
            "folder_path": stored.folder_path,
            "retention_days": stored.retention_days,
            "encrypted": stored.encrypted_passphrase is not None,
        }
    return {
        "configured": destination is not None,
        # "settings" : réglé ici ; "env" : ancienne variable du .env.
        "source": "settings" if stored is not None else ("env" if destination is not None else None),
        "directory": destination[0].label if destination else None,
        "retention_days": destination[1] if destination else None,
        "settings": settings,
        "last": read_export_status(),
    }


@router.get(
    "/export",
    dependencies=[Depends(require_admin)],
)
def get_backup_export(db: Session = Depends(get_db)) -> dict:
    """Destination externe (NAS) réglée et résultat de la dernière copie."""

    return _export_state(db)


@router.put(
    "/export/settings",
    dependencies=[Depends(require_admin)],
)
def put_backup_export_settings(payload: BackupExportPayload, db: Session = Depends(get_db)) -> dict:
    from opencoach.services.backup_export_settings import BackupExportSettingsError, save_settings

    try:
        save_settings(db, payload.draft())
    except BackupExportSettingsError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _export_state(db)


class BackupEncryptionPayload(BaseModel):
    passphrase: str = Field(min_length=1, max_length=500)


@router.put(
    "/export/encryption",
)
def put_backup_export_encryption(payload: BackupEncryptionPayload, db: Session = Depends(get_db)) -> dict:
    """Copies du NAS chiffrées par une phrase secrète (gardée ailleurs par l'administrateur)."""

    from opencoach.services.backup_export_settings import BackupExportSettingsError, save_passphrase

    try:
        save_passphrase(db, payload.passphrase)
    except BackupExportSettingsError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _export_state(db)


@router.delete(
    "/export/encryption",
)
def delete_backup_export_encryption(db: Session = Depends(get_db)) -> dict:
    from opencoach.services.backup_export_settings import BackupExportSettingsError, save_passphrase

    try:
        save_passphrase(db, None)
    except BackupExportSettingsError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _export_state(db)


@router.post(
    "/export/test",
    dependencies=[Depends(require_admin)],
)
def test_backup_export(payload: BackupExportPayload, db: Session = Depends(get_db)) -> dict:
    """Essaie la destination sans l'enregistrer : écrit puis efface un petit fichier."""

    from opencoach.backup.export import BackupExportError
    from opencoach.services.backup_export_settings import BackupExportSettingsError, target_for

    try:
        target = target_for(db, payload.draft())
    except BackupExportSettingsError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    try:
        target.check()
    except BackupExportError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    finally:
        target.close()
    return {"destination": target.label}


@router.post(
    "/export",
    response_model=JobResponse,
    status_code=202,
    dependencies=[Depends(require_admin)],
)
def run_backup_export(db: Session = Depends(get_db), user_id: UUID = Depends(get_current_user_id)) -> JobResponse:
    """Copie tout de suite la dernière sauvegarde vers la destination externe."""

    from opencoach.backup.export import BackupExportError, run_export
    from opencoach.services.backup_export_settings import load_destination

    if load_destination(db) is None:
        raise HTTPException(status_code=409, detail="Aucune destination réglée pour la copie des sauvegardes.")
    backups = _service().list_backups()
    if not backups:
        raise HTTPException(status_code=409, detail="Aucune sauvegarde à copier : crée-en une d'abord.")
    factory = background.session_factory(db)
    path = backups[0].path

    def work(_job: background.Job) -> dict:
        with factory() as session:
            try:
                result = run_export(path, session)
            except BackupExportError as exc:
                raise background.JobError(str(exc)) from exc
        return {"filename": result.filename, "directory": result.destination, "deleted": result.deleted}

    return job_response(background.start("backup_export", user_id, work))


@router.get(
    "/status",
    response_model=BackupStatusResponse,
    dependencies=[Depends(require_admin)],
)
def get_backup_status() -> BackupStatusResponse:
    if not STATUS_PATH.is_file():
        return BackupStatusResponse(
            status="unknown",
            executed_at=None,
            filename=None,
            error=None,
        )

    try:
        payload = json.loads(
            STATUS_PATH.read_text(
                encoding="utf-8",
            )
        )

        return BackupStatusResponse(
            status=payload.get(
                "status",
                "unknown",
            ),
            executed_at=payload.get(
                "executed_at",
            ),
            filename=payload.get(
                "filename",
            ),
            error=payload.get(
                "error",
            ),
        )

    except (
        OSError,
        json.JSONDecodeError,
        ValueError,
    ):
        return BackupStatusResponse(
            status="unknown",
            executed_at=None,
            filename=None,
            error=None,
        )


# Phrase secrète d'une copie chiffrée du NAS, en base64 (UTF-8) : un en-tête n'accepte que l'ASCII.
PASSPHRASE_HEADER = "x-opencoach-passphrase"
PASSPHRASE_REQUIRED = "Cette sauvegarde est chiffrée : entre sa phrase secrète."


def _decrypted_upload(archive: bytes, encoded_passphrase: str | None) -> bytes:
    import base64
    import binascii

    from opencoach.backup.encryption import BackupDecryptionError, decrypt_bytes, is_encrypted

    if not is_encrypted(archive[:16]):
        return archive
    if not encoded_passphrase:
        raise HTTPException(status_code=422, detail=PASSPHRASE_REQUIRED)
    try:
        passphrase = base64.b64decode(encoded_passphrase, validate=True).decode("utf-8")
    except (binascii.Error, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=422, detail="Phrase secrète illisible.") from exc
    try:
        return decrypt_bytes(archive, passphrase)
    except BackupDecryptionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post(
    "/restore",
    response_model=BackupRestoreResponse,
)
async def restore_uploaded_backup(
    request: Request,
    background_tasks: BackgroundTasks,
) -> BackupRestoreResponse:
    content_type = (
        request.headers.get(
            "content-type",
            ""
        )
    )

    allowed = (
        "application/zip"
        in content_type
        or "application/octet-stream"
        in content_type
    )

    if not allowed:
        raise HTTPException(
            status_code=415,
            detail=(
                "Un fichier ZIP OpenCoach "
                "est attendu."
            ),
        )

    # En accès public uniquement tant qu'aucun compte n'existe.
    db = SessionLocal()
    try:
        has_users = db.scalar(select(User.id).limit(1)) is not None
    finally:
        db.close()

    if has_users:
        if not getattr(request.state, "user_id", None):
            raise HTTPException(status_code=401, detail="Connecte-toi pour restaurer une sauvegarde.")
        db = SessionLocal()
        try:
            require_admin(_session_user_uuid(request), db)
        finally:
            db.close()

    archive = _decrypted_upload(await request.body(), request.headers.get(PASSPHRASE_HEADER))
    service = (
        _restore_service()
    )

    try:
        # Ferme les connexions SQLAlchemy
        # actuellement dans le pool.
        engine.dispose()

        # Le .env n'est restauré qu'à la première installation : ensuite,
        # une archive importée ne doit pas pouvoir remplacer les secrets.
        result = (
            service.restore_archive_bytes(
                archive,
                restore_environment=not has_users,
            )
        )

        engine.dispose()

    except (
        ValueError,
        RuntimeError,
        FileNotFoundError,
    ) as exc:
        engine.dispose()

        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    planning_status, planning_session_count, planning_message = (
        _restore_training_planning(request)
    )
    engine.dispose()

    if result.environment_restored:
        background_tasks.add_task(_restart_backend_after_response)

    return BackupRestoreResponse(
        restored=True,
        safety_backup_filename=result.safety_backup.filename,
        imported_revision=result.imported_revision,
        environment_restored=result.environment_restored,
        planning_status=planning_status,
        planning_session_count=planning_session_count,
        planning_message=planning_message,
    )


@router.post(
    "/{filename}/restore",
    response_model=BackupRestoreResponse,
    dependencies=[Depends(require_admin)],
)
def restore_existing_backup(
    filename: str,
    request: Request,
    background_tasks: BackgroundTasks,
) -> BackupRestoreResponse:
    service = (
        _restore_service()
    )

    try:
        engine.dispose()

        result = (
            service.restore_existing_backup(
                filename,
                restore_environment=False,
            )
        )

        engine.dispose()

    except ValueError as exc:
        engine.dispose()

        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    except FileNotFoundError as exc:
        engine.dispose()

        raise HTTPException(
            status_code=404,
            detail="Sauvegarde introuvable.",
        ) from exc

    except RuntimeError as exc:
        engine.dispose()

        raise HTTPException(
            status_code=500,
            detail=str(exc),
        ) from exc

    planning_status, planning_session_count, planning_message = (
        _restore_training_planning(request)
    )
    engine.dispose()

    if result.environment_restored:
        background_tasks.add_task(_restart_backend_after_response)

    return BackupRestoreResponse(
        restored=True,
        safety_backup_filename=result.safety_backup.filename,
        imported_revision=result.imported_revision,
        environment_restored=result.environment_restored,
        planning_status=planning_status,
        planning_session_count=planning_session_count,
        planning_message=planning_message,
    )


@router.delete(
    "/{filename}",
    status_code=204,
    dependencies=[Depends(require_admin)],
)
def delete_backup(
    filename: str,
) -> Response:
    service = _service()

    try:
        path = (
            service.get_backup_path(
                filename
            )
        )

        path.unlink()

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail="Sauvegarde introuvable.",
        ) from exc

    return Response(
        status_code=204
    )


@router.get(
    "/{filename}/download",
    dependencies=[Depends(require_admin)],
)
def download_backup(
    filename: str,
) -> FileResponse:
    service = _service()

    try:
        path = (
            service.get_backup_path(
                filename
            )
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail="Sauvegarde introuvable.",
        ) from exc

    return FileResponse(
        path=path,
        filename=path.name,
        media_type="application/zip",
    )
