"""Tours de la montre pour une sortie COROS sans détail (fichier FIT plus disponible)."""

from __future__ import annotations

import logging
from typing import Any, Callable
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.integrations.coros.laps import LAPS_TOOL, parse_laps

logger = logging.getLogger(__name__)

# Les tours d'une sortie passée ne changent plus : gardés jusqu'au redémarrage.
_cache: dict[UUID, list[dict[str, Any]]] = {}


def clear_watch_laps_cache() -> None:
    _cache.clear()


def watch_laps(
    db: Session,
    activity: Any,
    *,
    client_factory: Callable[[str], Any] | None = None,
) -> list[dict[str, Any]]:
    """Tours enregistrés par la montre, ou liste vide (autre fournisseur, COROS absent)."""

    if activity.provider != "coros":
        return []
    if activity.id in _cache:
        return _cache[activity.id]
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.services.coros_activity_details import (
        _SPORT_CODES,
        _sport_codes_from_snapshots,
        coros_access_token,
    )

    sport_code = (
        _sport_codes_from_snapshots(db, activity.athlete_profile_id).get(activity.provider_activity_id)
        or _SPORT_CODES.get(activity.sport_type)
    )
    if sport_code is None:
        return []
    try:
        # Le renouvellement de l'accès appelle COROS, lui aussi : injoignable, la page s'affiche sans les tours.
        token = coros_access_token(db, activity.athlete_profile_id)
        if not token:
            return []
        laps = parse_laps(
            (client_factory or CorosMcpClient)(token).call_tool(
                LAPS_TOOL, {"labelId": activity.provider_activity_id, "sportType": sport_code}
            )
        )
    except Exception as error:  # noqa: BLE001
        logger.warning("Tours COROS illisibles : %s", error)
        return []
    _cache[activity.id] = laps
    return laps
