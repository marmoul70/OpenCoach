from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from opencoach.api.coros_push import CorosPush, disable_connection
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.database.models import CorosSyncLock, IntegrationConnection
from opencoach.database.session import get_db
from opencoach.integrations.coros.client import CorosMcpClient
from opencoach.integrations.coros.tokens import refresh_secret_if_needed
from opencoach.integrations.coros.errors import (
    CorosMcpAuthenticationError,
    CorosMcpError,
    CorosMcpProtocolError,
)
from opencoach.integrations.coros.oauth import (
    CorosOAuthClientService,
    CorosPendingLogin,
)
from opencoach.security import SecretCipher, SecretCipherError
from opencoach.services.coros_sync_job import COROS_SYNC_JOBS, run_coros_sync_job


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/integrations/coros",
    tags=["integrations"],
)

DEFAULT_REDIRECT_URI = "http://127.0.0.1:43123/callback"
DEFAULT_CATEGORIES = {
    "activities": True,
    "activity_details": True,
    "fit_files": False,
    "sleep": True,
    "hrv": True,
    "heart_rate": True,
    "stress": True,
    "daily_health": True,
    "training_load": True,
}


class CorosSettingsUpdate(BaseModel):
    enabled: bool = True
    sync_interval_hours: int = Field(default=12, ge=0, le=24)
    categories: dict[str, bool]


class CorosWorkoutPushRequest(BaseModel):
    confirmed_no_duplicate: bool = False


def _cipher() -> SecretCipher:
    try:
        return SecretCipher.from_env()
    except SecretCipherError as exc:
        raise HTTPException(
            status_code=503,
            detail="La clé de chiffrement OpenCoach n'est pas configurée.",
        ) from exc


def _connection(
    db: Session,
    athlete_profile_id: UUID,
) -> IntegrationConnection | None:
    return db.scalar(
        select(IntegrationConnection).where(
            IntegrationConnection.athlete_profile_id == athlete_profile_id,
            IntegrationConnection.provider == "coros",
        )
    )


def _recover_interrupted_coros_sync(
    db: Session,
    athlete_profile_id: UUID,
    connection: IntegrationConnection | None,
) -> None:
    """Mark a persisted job interrupted when its in-process worker no longer exists."""
    if connection is None:
        return

    state = dict((connection.config or {}).get("coros_sync_job") or {})
    if state.get("status") not in {"pending", "running"}:
        return

    raw_job_id = state.get("job_id")
    try:
        job_id = UUID(str(raw_job_id))
    except (TypeError, ValueError):
        job_id = None

    # PID lets multiple API workers distinguish a live job owned by another
    # process from a job left behind by a server restart.
    worker_pid = state.get("worker_pid")
    if isinstance(worker_pid, int) and worker_pid > 0:
        try:
            os.kill(worker_pid, 0)
            return
        except PermissionError:
            return
        except ProcessLookupError:
            # The worker process is definitively gone.
            pass
        except OSError:
            # An unexpected OS error is not proof that the worker stopped.
            # Keep the lock; a later status check can retry recovery safely.
            return
    elif job_id is not None and COROS_SYNC_JOBS.get(job_id) is not None:
        return

    state.update({
        "status": "interrupted",
        "finished_at": datetime.now(timezone.utc).isoformat(),
        "error": (
            "La synchronisation COROS a été interrompue par un arrêt du serveur. "
            "Relance-la pour reprendre au dernier point sauvegardé."
        ),
    })
    connection.config = {
        **(connection.config or {}),
        "coros_sync_job": state,
    }

    lock = db.get(CorosSyncLock, athlete_profile_id)
    if lock is not None and lock.job_id == str(raw_job_id):
        db.delete(lock)
    db.commit()


def _oauth() -> CorosOAuthClientService:
    return CorosOAuthClientService(
        redirect_uri=os.getenv(
            "OPENCOACH_COROS_REDIRECT_URI",
            DEFAULT_REDIRECT_URI,
        ),
    )


def _read_secret(
    connection: IntegrationConnection,
    cipher: SecretCipher,
) -> dict[str, Any]:
    if connection.encrypted_secret is None:
        return {}
    try:
        return json.loads(
            cipher.decrypt(connection.encrypted_secret)
        )
    except (SecretCipherError, ValueError) as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de lire les identifiants COROS chiffrés.",
        ) from exc


def _save_secret(
    connection: IntegrationConnection,
    cipher: SecretCipher,
    payload: dict[str, Any],
) -> None:
    connection.encrypted_secret = cipher.encrypt(
        json.dumps(payload, separators=(",", ":"))
    )


@router.get("/fitness-status")
def get_coros_fitness_status(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Récupération du moment et forme COROS (VO2max, seuil, prédictions)."""
    from opencoach.services.device_status import fitness_status as coros_fitness_status

    return coros_fitness_status(db, athlete_profile_id)


@router.get("/connection")
def get_coros_connection(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    connection = _connection(db, athlete_profile_id)
    if connection is None:
        return {
            "provider": "coros",
            "configured": False,
            "connected": False,
            "enabled": False,
            "last_synced_at": None,
            "sync_interval_hours": 12,
            "categories": DEFAULT_CATEGORIES,
            "initial_import_months": 6,
            "sync_job": None,
            "sync_overdue_hours": None,
            "activities_synced_at": None,
        }

    _recover_interrupted_coros_sync(db, athlete_profile_id, connection)
    config = connection.config or {}
    return {
        "provider": "coros",
        "configured": True,
        "connected": bool(config.get("connected")),
        "enabled": connection.enabled,
        "last_synced_at": (
            connection.last_synced_at.isoformat()
            if connection.last_synced_at
            else None
        ),
        "sync_interval_hours": config.get("sync_interval_hours", 12),
        "categories": config.get("categories", DEFAULT_CATEGORIES),
        "initial_import_months": 6,
        "sync_job": config.get("coros_sync_job"),
        # Garde-fou : heures écoulées depuis la dernière synchro réussie
        # quand elle dépasse la fréquence choisie (+ marge), sinon None.
        "sync_overdue_hours": _sync_overdue_hours(connection, config),
        "activities_synced_at": (
            (config.get("coros_activities_sync") or {}).get("finished_at")
        ),
    }


def _sync_overdue_hours(connection, config: dict) -> int | None:
    from opencoach.services.sync_watchdog import connection_overdue

    if not connection.enabled:
        return None
    overdue = connection_overdue(
        last_synced_at=connection.last_synced_at,
        config=config,
        now=datetime.now(timezone.utc),
    )
    return int(overdue[0].total_seconds() // 3600) if overdue else None


@router.post("/oauth/start")
def start_coros_oauth(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    cipher = _cipher()
    try:
        pending = _oauth().begin_login()
    except CorosMcpError as exc:
        raise HTTPException(
            status_code=502,
            detail="Impossible de démarrer la connexion COROS.",
        ) from exc

    connection = _connection(db, athlete_profile_id)
    if connection is None:
        connection = IntegrationConnection(
            athlete_profile_id=athlete_profile_id,
            provider="coros",
            enabled=False,
            config={
                "athlete_id": "coros",
                "connected": False,
                "sync_interval_hours": 12,
                "categories": DEFAULT_CATEGORIES,
            },
        )
        db.add(connection)

    connection.config = {
        **(connection.config or {}),
        "athlete_id": "coros",
        "connected": False,
    }
    _save_secret(
        connection,
        cipher,
        {
            "status": "pending",
            "client_id": pending.client_id,
            "code_verifier": pending.code_verifier,
            "state": pending.state,
            "authorize_url": pending.authorize_url,
            "session_id": pending.session_id,
            "poll_token": pending.poll_token,
            "login_url": pending.login_url,
        },
    )
    db.commit()

    return {
        "login_url": pending.login_url,
        "status": "pending",
    }


@router.post("/oauth/poll")
def poll_coros_oauth(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, str | bool]:
    connection = _connection(db, athlete_profile_id)
    if connection is None or connection.encrypted_secret is None:
        raise HTTPException(
            status_code=409,
            detail="Aucune connexion COROS en attente.",
        )

    cipher = _cipher()
    secret = _read_secret(connection, cipher)
    if secret.get("status") == "connected":
        return {"connected": True, "status": "connected"}

    if secret.get("status") != "pending":
        raise HTTPException(
            status_code=409,
            detail="Aucune autorisation COROS en attente.",
        )

    pending = CorosPendingLogin(
        client_id=secret["client_id"],
        code_verifier=secret["code_verifier"],
        state=secret["state"],
        authorize_url=secret["authorize_url"],
        session_id=secret["session_id"],
        poll_token=secret["poll_token"],
        login_url=secret["login_url"],
    )

    oauth = _oauth()
    try:
        login_ticket = oauth.claim_login_ticket(pending)
        if login_ticket is None:
            return {"connected": False, "status": "pending"}

        tokens = oauth.exchange_login_ticket(
            pending,
            login_ticket,
        )
    except CorosMcpAuthenticationError as exc:
        raise HTTPException(
            status_code=401,
            detail="L'autorisation COROS a échoué ou a expiré.",
        ) from exc
    except CorosMcpProtocolError as exc:
        raise HTTPException(
            status_code=502,
            detail="La réponse d'authentification COROS est invalide.",
        ) from exc

    _save_secret(
        connection,
        cipher,
        {
            "status": "connected",
            "client_id": pending.client_id,
            "access_token": tokens.access_token,
            "refresh_token": tokens.refresh_token,
            "token_type": tokens.token_type,
            "scope": tokens.scope,
            "expires_at": (
                datetime.now(timezone.utc).timestamp()
                + tokens.expires_in
            ),
        },
    )
    connection.enabled = True
    connection.config = {
        **(connection.config or {}),
        "connected": True,
    }
    db.commit()

    return {"connected": True, "status": "connected"}


@router.put("/settings")
def update_coros_settings(
    payload: CorosSettingsUpdate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    connection = _connection(db, athlete_profile_id)
    if connection is None:
        raise HTTPException(
            status_code=409,
            detail="Connecte d'abord ton compte COROS.",
        )

    current = connection.config or {}
    connection.enabled = payload.enabled
    connection.config = {
        **current,
        "sync_interval_hours": payload.sync_interval_hours,
        # Ne conserver que les catégories connues et compléter les nouvelles
        # préférences avec leurs valeurs par défaut (compatibilité UI/API).
        "categories": {
            key: bool(payload.categories.get(key, DEFAULT_CATEGORIES[key]))
            for key in DEFAULT_CATEGORIES
        },
    }
    db.commit()

    return {
        "enabled": connection.enabled,
        "sync_interval_hours": connection.config["sync_interval_hours"],
        "categories": connection.config["categories"],
    }


@router.post("/test")
def test_coros_connection(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Vérifie le renouvellement OAuth et l'accès au serveur MCP."""
    connection = _connection(db, athlete_profile_id)
    if connection is None or not connection.enabled:
        raise HTTPException(status_code=409, detail="Connecte d'abord ton compte COROS.")
    cipher = _cipher()
    secret = _read_secret(connection, cipher)
    if secret.get("status") != "connected":
        raise HTTPException(status_code=409, detail="La connexion COROS doit être réautorisée.")
    try:
        refreshed = refresh_secret_if_needed(secret, _oauth(), now=datetime.now(timezone.utc).timestamp())
        tools = CorosMcpClient(refreshed["access_token"]).list_tools()
    except CorosMcpAuthenticationError as exc:
        connection.enabled = False
        connection.config = {**(connection.config or {}), "connected": False}
        db.commit()
        raise HTTPException(status_code=401, detail="La connexion COROS a expiré. Reconnecte ton compte.") from exc
    except CorosMcpError as exc:
        raise HTTPException(status_code=502, detail="Le serveur COROS MCP est temporairement indisponible.") from exc
    if refreshed != secret:
        _save_secret(connection, cipher, refreshed)
    db.commit()
    return {
        "connected": True,
        "mcp_reachable": True,
        "available_tools": [
            {
                "name": tool.get("name"),
                "description": tool.get("description", ""),
                "input_schema": tool.get("inputSchema", {}),
            }
            for tool in tools
            if tool.get("name")
        ],
        "available_tools_count": len(tools),
    }


@router.post("/workouts/{session_id}/push")
def push_training_session_to_coros(
    session_id: UUID,
    payload: CorosWorkoutPushRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Crée ou actualise la séance OpenCoach planifiée dans le calendrier COROS."""
    push = CorosPush(db, athlete_profile_id, session_id, confirmed=payload.confirmed_no_duplicate)
    already_up_to_date = push.prepare()
    if already_up_to_date is not None:
        return already_up_to_date
    return push.send(*_open_coros(db, athlete_profile_id))


def _open_coros(
    db: Session, athlete_profile_id: UUID
) -> tuple[IntegrationConnection, CorosMcpClient, list[dict[str, Any]]]:
    """Connexion de l'athlète prête à servir, avec les outils que COROS propose."""
    connection = _connection(db, athlete_profile_id)
    if connection is None or not connection.enabled:
        raise HTTPException(
            status_code=409,
            detail="Connecte et active d'abord ton compte COROS.",
        )

    cipher = _cipher()
    secret = _read_secret(connection, cipher)
    if secret.get("status") != "connected":
        raise HTTPException(
            status_code=409,
            detail="La connexion COROS doit être réautorisée.",
        )

    try:
        refreshed = refresh_secret_if_needed(
            secret,
            _oauth(),
            now=datetime.now(timezone.utc).timestamp(),
        )
        if refreshed != secret:
            _save_secret(connection, cipher, refreshed)
            db.commit()

        client = CorosMcpClient(refreshed["access_token"])
        tools = client.list_tools()
    except CorosMcpAuthenticationError as exc:
        disable_connection(db, connection)
        raise HTTPException(
            status_code=401,
            detail="La connexion COROS a expiré. Reconnecte ton compte.",
        ) from exc
    except CorosMcpError as exc:
        raise HTTPException(
            status_code=502,
            detail="Le serveur COROS MCP est temporairement indisponible.",
        ) from exc
    return connection, client, tools


@router.post("/sync")
def sync_coros_history(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Import synchrone compatible, exécuté par le worker COROS partagé."""
    connection = _connection(db, athlete_profile_id)
    if connection is None or not connection.enabled:
        raise HTTPException(status_code=409, detail="Connecte d'abord ton compte COROS.")
    if db.get(CorosSyncLock, athlete_profile_id) is not None:
        raise HTTPException(status_code=409, detail="Une synchronisation COROS est déjà en cours.")

    job = COROS_SYNC_JOBS.create(athlete_profile_id)
    job_id = job.id
    db.add(CorosSyncLock(
        athlete_profile_id=athlete_profile_id,
        job_id=str(job_id),
    ))
    connection.config = {
        **(connection.config or {}),
        "coros_sync_job": {
            "job_id": str(job_id),
            "worker_pid": os.getpid(),
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "finished_at": None,
            "result": None,
            "error": None,
            "progress": {"category": None, "next_date": None},
        },
    }
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        COROS_SYNC_JOBS.discard(job_id)
        raise HTTPException(
            status_code=409,
            detail="Une synchronisation COROS est déjà en cours.",
        ) from exc

    # Même worker que /sync/start : checkpoint, import initial, statut,
    # rafraîchissement OAuth et libération du verrou ont une seule implémentation.
    run_coros_sync_job(job_id=job_id, athlete_profile_id=athlete_profile_id)
    COROS_SYNC_JOBS.discard(job_id)

    db.expire_all()
    refreshed_connection = _connection(db, athlete_profile_id)
    state = (
        (refreshed_connection.config or {}).get("coros_sync_job")
        if refreshed_connection is not None
        else None
    )
    if not state or state.get("job_id") != str(job_id):
        raise HTTPException(
            status_code=500,
            detail="L'état de la synchronisation COROS est introuvable.",
        )
    if state.get("status") != "success":
        status_code = state.get("http_status", 502)
        if status_code not in {401, 502}:
            status_code = 502
        raise HTTPException(
            status_code=status_code,
            detail=state.get("error") or "La synchronisation COROS a échoué.",
        )
    return {"status": "completed", **(state.get("result") or {})}


@router.post("/sync/start")
def start_coros_sync(
    background_tasks: BackgroundTasks,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    connection = _connection(db, athlete_profile_id)
    if connection is None or not connection.enabled:
        raise HTTPException(status_code=409, detail="Connecte d'abord ton compte COROS.")
    active = COROS_SYNC_JOBS.find_active(athlete_profile_id)
    if active is not None:
        return {"job_id": str(active.id), "status": active.status}

    _recover_interrupted_coros_sync(db, athlete_profile_id, connection)
    existing_lock = db.get(CorosSyncLock, athlete_profile_id)
    if existing_lock is not None:
        persisted_job = (connection.config or {}).get("coros_sync_job") or {}
        # A live worker may legitimately run longer than the stale-lock
        # threshold. Never evict its lock just because a window is slow.
        if (
            persisted_job.get("job_id") == existing_lock.job_id
            and persisted_job.get("status") in {"pending", "running"}
        ):
            return {
                "job_id": existing_lock.job_id,
                "status": persisted_job["status"],
            }
        lock_age = datetime.now(timezone.utc).replace(tzinfo=None) - existing_lock.acquired_at
        if lock_age > timedelta(minutes=30):
            # Récupère un verrou orphelin après arrêt brutal du processus.
            db.delete(existing_lock)
            db.commit()
        else:
            return {"job_id": existing_lock.job_id, "status": "running"}

    job = COROS_SYNC_JOBS.create(athlete_profile_id)
    db.add(CorosSyncLock(
        athlete_profile_id=athlete_profile_id,
        job_id=str(job.id),
    ))
    try:
        connection.config = {
            **(connection.config or {}),
            "coros_sync_job": {
                "job_id": str(job.id),
                "worker_pid": os.getpid(),
                "status": "pending",
                "created_at": job.created_at.isoformat(),
                "finished_at": None,
                "result": None,
                "error": None,
                "progress": {"category": None, "next_date": None},
            },
        }
        db.commit()
    except IntegrityError:
        db.rollback()
        COROS_SYNC_JOBS.discard(job.id)
        existing_lock = db.get(CorosSyncLock, athlete_profile_id)
        if existing_lock is None:
            raise HTTPException(status_code=409, detail="Un import COROS est déjà en cours.")
        return {"job_id": existing_lock.job_id, "status": "running"}

    background_tasks.add_task(run_coros_sync_job, job_id=job.id, athlete_profile_id=athlete_profile_id)
    return {"job_id": str(job.id), "status": job.status}


@router.get("/sync/status/{job_id}")
def get_coros_sync_status(
    job_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    connection = _connection(db, athlete_profile_id)
    _recover_interrupted_coros_sync(db, athlete_profile_id, connection)
    state = (connection.config or {}).get("coros_sync_job") if connection else None
    if not state or state.get("job_id") != str(job_id):
        raise HTTPException(status_code=404, detail="Import COROS introuvable.")
    return {
        "job_id": state["job_id"],
        "status": state.get("status", "unknown"),
        "created_at": state.get("created_at"),
        "finished_at": state.get("finished_at"),
        "result": state.get("result"),
        "error": state.get("error"),
        "progress": state.get("progress"),
    }
