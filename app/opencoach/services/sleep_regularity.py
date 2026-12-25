"""Régularité du sommeil sur les 14 dernières nuits (COROS ``querySleepStages``, deux appels de 7 nuits)."""

from __future__ import annotations

import logging
import time
from datetime import date, timedelta
from typing import Any, Callable
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.coaching.sleep_regularity import NightTimes, clock_text, sleep_regularity
from opencoach.integrations.coros.sleep_stages import STAGES_TOOL, parse_sleep_stages

logger = logging.getLogger(__name__)

NIGHTS = 14
_DAYS_PER_CALL = 7
_CACHE_SECONDS = 3 * 3600
_cache: dict[tuple[UUID, date], tuple[float, dict[str, Any] | None]] = {}


def clear_sleep_regularity_cache() -> None:
    _cache.clear()


def _since_evening(value) -> int:
    return (value.hour * 60 + value.minute - 18 * 60) % (24 * 60)


def load_sleep_regularity(
    db: Session,
    athlete_profile_id: UUID,
    *,
    today: date,
    client_factory: Callable[[str], Any] | None = None,
) -> dict[str, Any] | None:
    """Horaires des 14 dernières nuits et verdict, ou None (pas de COROS, trop peu de nuits)."""

    key = (athlete_profile_id, today)
    cached = _cache.get(key)
    if cached and time.monotonic() - cached[0] < _CACHE_SECONDS:
        return cached[1]
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.services.coros_activity_details import coros_access_token

    token = coros_access_token(db, athlete_profile_id)
    if not token:
        return None
    start = today - timedelta(days=NIGHTS - 1)
    client = (client_factory or CorosMcpClient)(token)
    nights = []
    try:
        # COROS ne rend que 7 nuits par appel : deux appels de 7 jours.
        for first in (start, start + timedelta(days=_DAYS_PER_CALL)):
            last = min(first + timedelta(days=_DAYS_PER_CALL - 1), today)
            nights += parse_sleep_stages(
                client.call_tool(STAGES_TOOL, {"startDate": first.strftime("%Y%m%d"), "endDate": last.strftime("%Y%m%d")})
            )
    except Exception as error:  # noqa: BLE001
        logger.warning("Horaires de sommeil COROS illisibles : %s", error)
        return None
    times = []
    seen = set()
    for night in sorted(nights, key=lambda item: item.day):
        if night.day in seen:
            continue
        seen.add(night.day)
        main = next((episode for episode in night.episodes if episode.main), None)
        if main is not None and start <= night.day <= today:
            times.append(NightTimes(day=night.day, start=main.start, end=main.end))
    verdict = sleep_regularity(times)
    result = None if verdict is None else {
        "level": verdict.level,
        "title": verdict.title,
        "message": verdict.message,
        "usual_bedtime": verdict.usual_bedtime,
        "usual_wake": verdict.usual_wake,
        "bedtime_spread": verdict.bedtime_spread,
        "wake_spread": verdict.wake_spread,
        "weekend_shift": verdict.weekend_shift,
        "nights": [
            {
                "day": item.day.isoformat(),
                "bedtime": clock_text(_since_evening(item.start)),
                "wake": clock_text(_since_evening(item.end)),
                # Minutes depuis 18 h, pour le dessin.
                "start": _since_evening(item.start),
                "end": _since_evening(item.end),
            }
            for item in times
        ],
    }
    _cache[key] = (time.monotonic(), result)
    return result
