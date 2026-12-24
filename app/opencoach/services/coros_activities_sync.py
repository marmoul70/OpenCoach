"""Synchronisation légère des activités COROS (toutes les 15 minutes).

La synchronisation complète (santé, sommeil, VFC, charge) garde la
fréquence choisie dans les réglages. Celle-ci ne relit que les
activités d'hier et d'aujourd'hui, pour qu'une sortie remonte dans
le quart d'heure qui suit son envoi à l'app COROS.

Elle ne modifie ni ``last_synced_at`` ni l'état de l'import initial ;
son propre état est conservé dans ``config["coros_activities_sync"]``.
"""

from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select

from opencoach.integrations.coros.activity_mapper import ATHLETE_TIMEZONE

ACTIVITIES_SYNC_KEY = "coros_activities_sync"
LOOKBACK_DAYS = 1

logger = logging.getLogger(__name__)


def run_coros_activities_sync(athlete_profile_id: UUID) -> str:
    """Retourne ``success``, ``error`` ou ``expired`` (accès refusé)."""

    from opencoach.database.models import IntegrationConnection
    from opencoach.database.session import SessionLocal
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.integrations.coros.errors import CorosMcpAuthenticationError
    from opencoach.integrations.coros.oauth import CorosOAuthClientService
    from opencoach.integrations.coros.sync import CorosImportService
    from opencoach.integrations.coros.tokens import refresh_secret_if_needed
    from opencoach.security import SecretCipher
    from opencoach.services.coros_fitness_status import LIGHT_SYNC_MIN_AGE
    from opencoach.services.coros_sync_job import (
        LIGHT_SYNC_DOWNLOADS,
        _assign_new_activities_to_shoes,
        _import_activity_details,
        _refresh_fitness_status,
        _remind_activities_to_link,
    )

    started_at = datetime.now(timezone.utc)
    db = SessionLocal()
    try:
        connection = db.scalar(select(IntegrationConnection).where(
            IntegrationConnection.athlete_profile_id == athlete_profile_id,
            IntegrationConnection.provider == "coros",
        ))
        if connection is None or not connection.enabled or connection.encrypted_secret is None:
            return "error"
        cipher = SecretCipher.from_env()
        secret = json.loads(cipher.decrypt(connection.encrypted_secret))
        if secret.get("status") != "connected":
            return "expired"
        oauth = CorosOAuthClientService(
            redirect_uri=os.getenv(
                "OPENCOACH_COROS_REDIRECT_URI",
                "http://127.0.0.1:43123/callback",
            )
        )
        refreshed = refresh_secret_if_needed(
            secret,
            oauth,
            now=started_at.timestamp(),
        )
        # Un jeton renouvelé doit être conservé, sinon le suivant échoue.
        if refreshed != secret:
            connection.encrypted_secret = cipher.encrypt(
                json.dumps(refreshed, separators=(",", ":"))
            )
            db.commit()

        config = dict(connection.config or {})
        categories = {
            "activities": True,
            "activity_details": bool(
                (config.get("categories") or {}).get("activity_details", True)
            ),
        }
        # Jour de Paris : entre minuit et 1 h, la date UTC est encore celle de la veille.
        today = started_at.astimezone(ATHLETE_TIMEZONE).date()
        result = CorosImportService(
            CorosMcpClient(refreshed["access_token"]),
            db,
            athlete_profile_id,
        ).import_history(
            categories,
            today=today,
            start_date=today - timedelta(days=LOOKBACK_DAYS),
            checkpoint={},
        )
        connection.config = {
            **(connection.config or {}),
            ACTIVITIES_SYNC_KEY: {
                "status": "success",
                "finished_at": datetime.now(timezone.utc).isoformat(),
                "imported": result.get("imported_snapshots", {}).get("activities", 0),
            },
        }
        db.commit()
    except CorosMcpAuthenticationError:
        db.rollback()
        logger.exception("Accès COROS refusé (synchro des activités).")
        return "expired"
    except Exception:
        db.rollback()
        logger.exception("Échec de la synchro des activités COROS.")
        _save_error(db, athlete_profile_id)
        return "error"
    else:
        _assign_new_activities_to_shoes(db, athlete_profile_id, logger)
        _remind_activities_to_link(db, athlete_profile_id, started_at, logger)
        _import_activity_details(
            db,
            athlete_profile_id,
            refreshed["access_token"],
            LIGHT_SYNC_DOWNLOADS,
            logger,
        )
        _refresh_fitness_status(
            db,
            athlete_profile_id,
            refreshed["access_token"],
            logger,
            min_age=LIGHT_SYNC_MIN_AGE,
        )
        return "success"
    finally:
        db.close()


def _save_error(db, athlete_profile_id: UUID) -> None:
    from opencoach.database.models import IntegrationConnection

    try:
        connection = db.scalar(select(IntegrationConnection).where(
            IntegrationConnection.athlete_profile_id == athlete_profile_id,
            IntegrationConnection.provider == "coros",
        ))
        if connection is None:
            return
        previous = dict((connection.config or {}).get(ACTIVITIES_SYNC_KEY) or {})
        connection.config = {
            **(connection.config or {}),
            ACTIVITIES_SYNC_KEY: {**previous, "status": "error"},
        }
        db.commit()
    except Exception:  # noqa: BLE001
        db.rollback()


def last_activities_sync_at(config: dict | None) -> datetime | None:
    raw = ((config or {}).get(ACTIVITIES_SYNC_KEY) or {}).get("finished_at")
    if not raw:
        return None
    try:
        value = datetime.fromisoformat(raw)
    except ValueError:
        return None
    return value.astimezone(timezone.utc).replace(tzinfo=None) if value.tzinfo else value
