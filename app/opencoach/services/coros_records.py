"""Records personnels de course gardés par COROS, pour la carte « Tes records » de Forme."""

from __future__ import annotations

import logging
import time
from typing import Any, Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.integrations.coros.personal_records import RECORDS_TOOL, CorosRecord, parse_records

logger = logging.getLogger(__name__)

# Un record change au plus une fois par sortie : une lecture toutes les 3 h suffit.
_CACHE_SECONDS = 3 * 3600
_cache: dict[UUID, tuple[float, list[CorosRecord]]] = {}


def clear_coros_records_cache() -> None:
    _cache.clear()


def coros_records(
    db: Session,
    athlete_profile_id: UUID,
    *,
    client_factory: Callable[[str], Any] | None = None,
) -> dict[str, Any]:
    from opencoach.database.models import Activity
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.services.coros_activity_details import coros_access_token

    cached = _cache.get(athlete_profile_id)
    if cached and time.monotonic() - cached[0] < _CACHE_SECONDS:
        records = cached[1]
    else:
        token = coros_access_token(db, athlete_profile_id)
        if not token:
            return {"connected": False, "records": []}
        try:
            records = parse_records((client_factory or CorosMcpClient)(token).call_tool(RECORDS_TOOL, {"sport": "run"}))
        except Exception as error:  # noqa: BLE001
            logger.warning("Records COROS illisibles : %s", error)
            return {"connected": True, "records": []}
        _cache[athlete_profile_id] = (time.monotonic(), records)

    ids = {record.activity_id for record in records if record.activity_id}
    known = set(db.scalars(
        select(Activity.provider_activity_id).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.provider == "coros",
            Activity.provider_activity_id.in_(ids),
        )
    ).all()) if ids else set()
    return {
        "connected": True,
        "records": [
            {
                "label": record.label,
                "value": record.value,
                "day": record.day.isoformat(),
                # La sortie s'ouvre seulement si elle est dans OpenCoach.
                "activity_id": record.activity_id if record.activity_id in known else None,
            }
            for record in records
        ],
    }
