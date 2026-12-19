"""Envoi d'un parcours (GPX) dans l'application COROS.

COROS range le fichier dans « Parcours » ; l'athlète le synchronise ensuite
sur la montre pour la navigation. Un parcours associé à une séance part la
veille avec elle (``services/session_route.py``).
Toujours à pied (``routeType`` 2) : OpenCoach ne dessine que des parcours
de course et de randonnée.
"""

from __future__ import annotations

import logging
import re
import unicodedata
from typing import Any, Callable
from uuid import UUID

from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

UPLOAD_TOOL = "uploadRouteFile"
ON_FOOT = 2
# COROS coupe au-delà.
NAME_MAX = 95


class CorosRouteError(Exception):
    """Message prêt à montrer à l'athlète."""


class DuplicateRouteError(CorosRouteError):
    """Le parcours est déjà dans COROS."""


def gpx_file_name(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return (re.sub(r"[^A-Za-z0-9]+", "-", ascii_name).strip("-").lower() or "parcours") + ".gpx"


def send_route_to_coros(
    db: Session,
    athlete_profile_id: UUID,
    *,
    name: str,
    gpx: str,
    client_factory: Callable[[str], Any] | None = None,
) -> None:
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.integrations.coros.errors import CorosMcpAuthenticationError, CorosMcpToolError
    from opencoach.services.coros_activity_details import coros_access_token

    token = coros_access_token(db, athlete_profile_id)
    if not token:
        raise CorosRouteError("COROS n’est pas connecté : connecte-le dans Réglages → COROS.")
    client = (client_factory or CorosMcpClient)(token)
    try:
        client.call_tool(UPLOAD_TOOL, {
            "fileName": gpx_file_name(name),
            "fileContent": gpx,
            "routeName": name.strip()[:NAME_MAX] or "Parcours OpenCoach",
            "routeType": ON_FOOT,
        })
    except CorosMcpAuthenticationError as error:
        raise CorosRouteError("COROS refuse l’accès : reconnecte-le dans Réglages → COROS.") from error
    except CorosMcpToolError as error:
        detail = str(error).lower()
        if "already" in detail or "exist" in detail or "duplicate" in detail:
            raise DuplicateRouteError(
                "Ce parcours est déjà dans COROS. Pour l’envoyer de nouveau, supprime-le d’abord dans l’application COROS."
            ) from error
        logger.warning("Parcours refusé par COROS : %s", error)
        raise CorosRouteError("COROS a refusé le parcours. Réessaie plus tard.") from error
    except Exception as error:  # noqa: BLE001
        logger.warning("Envoi du parcours à COROS impossible : %s", error)
        raise CorosRouteError("COROS ne répond pas. Réessaie dans quelques minutes.") from error
