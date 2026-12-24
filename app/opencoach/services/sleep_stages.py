"""Phases d'une nuit (COROS ``querySleepStages``) pour le panneau Sommeil de Forme."""

from __future__ import annotations

import logging
import time
from datetime import date, datetime
from typing import Any, Callable
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.integrations.coros.sleep_stages import STAGES, STAGES_TOOL, SleepEpisode, parse_sleep_stages

logger = logging.getLogger(__name__)

# Une nuit passée ne change plus ; celle du jour peut encore arriver (synchro de la montre).
_TODAY_SECONDS = 20 * 60
_cache: dict[tuple[UUID, date], tuple[float, dict[str, Any] | None]] = {}


def clear_sleep_stages_cache() -> None:
    _cache.clear()


def _clock(value: datetime) -> str:
    return f"{value.hour} h {value.minute:02d}"


def _episode(episode: SleepEpisode) -> dict[str, Any]:
    offset = 0
    stages = []
    totals = {stage: 0 for stage in STAGES}
    for stage, minutes in episode.stages:
        stages.append({"stage": stage, "start": offset, "minutes": minutes})
        totals[stage] += minutes
        offset += minutes
    return {
        "start": episode.start.isoformat(),
        "end": episode.end.isoformat(),
        "bedtime": _clock(episode.start),
        "wake": _clock(episode.end),
        "minutes": int((episode.end - episode.start).total_seconds() // 60),
        "asleep_minutes": sum(totals[stage] for stage in ("rem", "light", "deep")),
        "stages": stages,
        "totals": totals,
    }


def sleep_stages(
    db: Session,
    athlete_profile_id: UUID,
    day: date,
    *,
    today: date,
    client_factory: Callable[[str], Any] | None = None,
) -> dict[str, Any] | None:
    """La nuit qui finit le jour ``day`` (jour du réveil), ou None."""

    key = (athlete_profile_id, day)
    cached = _cache.get(key)
    if cached and (day < today or time.monotonic() - cached[0] < _TODAY_SECONDS):
        return cached[1]
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.services.coros_activity_details import coros_access_token

    token = coros_access_token(db, athlete_profile_id)
    if not token:
        return None
    stamp = day.strftime("%Y%m%d")
    try:
        nights = parse_sleep_stages(
            (client_factory or CorosMcpClient)(token).call_tool(STAGES_TOOL, {"startDate": stamp, "endDate": stamp})
        )
    except Exception as error:  # noqa: BLE001
        logger.warning("Phases du sommeil COROS illisibles : %s", error)
        return None
    night = next((item for item in nights if item.day == day), None)
    main = next((episode for episode in night.episodes if episode.main), None) if night else None
    from opencoach.coaching.sleep_quality import night_remark

    main_night = None if main is None else _episode(main)
    result = None if main is None else {
        "day": day.isoformat(),
        "main": main_night,
        "remark": night_remark(main_night),
        "naps": [_episode(episode) for episode in night.episodes if not episode.main],
    }
    _cache[key] = (time.monotonic(), result)
    return result
