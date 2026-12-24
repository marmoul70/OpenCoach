"""Fiche d'une montre du Matériel : ce qu'elle a enregistré, et ce que COROS en dit."""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from datetime import date
from typing import Any, Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.integrations.coros.devices import DEVICES_TOOL, CorosDevice, parse_devices, same_watch

logger = logging.getLogger(__name__)

# La liste des appareils change rarement : une lecture par athlète toutes les 6 h.
_CACHE_SECONDS = 6 * 3600
_cache: dict[UUID, tuple[float, list[CorosDevice]]] = {}


def clear_watch_cache() -> None:
    _cache.clear()


@dataclass(frozen=True, slots=True)
class WatchUsage:
    activities: int
    distance_km: float
    hours: float
    first_day: date | None
    last_day: date | None


def _coros_devices(db: Session, athlete_profile_id: UUID, client_factory: Callable[[str], Any] | None) -> list[CorosDevice] | None:
    cached = _cache.get(athlete_profile_id)
    if cached and time.monotonic() - cached[0] < _CACHE_SECONDS:
        return cached[1]
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.services.coros_activity_details import coros_access_token

    token = coros_access_token(db, athlete_profile_id)
    if not token:
        return None
    try:
        devices = parse_devices((client_factory or CorosMcpClient)(token).call_tool(DEVICES_TOOL, {}))
    except Exception as error:  # noqa: BLE001
        logger.warning("Appareils COROS illisibles : %s", error)
        return None
    _cache[athlete_profile_id] = (time.monotonic(), devices)
    return devices


def _is_coros(model: str, brand: str | None) -> bool:
    return "coros" in f"{brand or ''} {model}".lower()


def watch_usage(
    db: Session,
    athlete_profile_id: UUID,
    model: str,
    brand: str | None,
    *,
    only_coros_watch: bool = False,
) -> WatchUsage:
    """Sorties enregistrées par la montre (nom de l'appareil). Les sorties COROS sans nom
    d'appareil (détail non téléchargé) reviennent à la seule montre COROS de l'athlète."""

    from opencoach.database.models import Activity
    from opencoach.database.repositories.activity_dedup import deduplicate_activities

    rows = db.scalars(select(Activity).where(Activity.athlete_profile_id == athlete_profile_id)).all()
    mine = deduplicate_activities([
        row for row in rows
        if same_watch(model, brand, row.device_name)
        or (only_coros_watch and row.device_name is None and row.provider == "coros")
    ])
    days = sorted((row.start_at_local or row.start_at).date() for row in mine)
    return WatchUsage(
        activities=len(mine),
        distance_km=round(sum(row.distance_m or 0 for row in mine) / 1000, 1),
        hours=round(sum(row.moving_time_seconds or row.elapsed_time_seconds or 0 for row in mine) / 3600, 1),
        first_day=days[0] if days else None,
        last_day=days[-1] if days else None,
    )


def watch_details(
    db: Session,
    athlete_profile_id: UUID,
    watch_id: str,
    *,
    client_factory: Callable[[str], Any] | None = None,
) -> dict[str, Any] | None:
    from opencoach.database.models import Watch

    watch = db.scalars(select(Watch).where(Watch.id == watch_id, Watch.athlete_profile_id == athlete_profile_id)).first()
    if watch is None:
        return None
    coros_watches = [
        item for item in db.scalars(select(Watch).where(Watch.athlete_profile_id == athlete_profile_id)).all()
        if _is_coros(item.model, item.brand)
    ]
    usage = watch_usage(
        db, athlete_profile_id, watch.model, watch.brand,
        only_coros_watch=_is_coros(watch.model, watch.brand) and len(coros_watches) == 1,
    )
    devices = _coros_devices(db, athlete_profile_id, client_factory)
    device = next((item for item in devices or [] if same_watch(watch.model, watch.brand, item.model or item.name)), None)
    return {
        "id": watch.id,
        "model": watch.model,
        "brand": watch.brand,
        "usage": {
            "activities": usage.activities,
            "distance_km": usage.distance_km,
            "hours": usage.hours,
            "first_day": usage.first_day.isoformat() if usage.first_day else None,
            "last_day": usage.last_day.isoformat() if usage.last_day else None,
        },
        "coros_connected": devices is not None,
        "coros": None if device is None else {
            "name": device.name,
            "model": device.model,
            "serial": device.serial,
            "warranty_until": device.warranty_until.isoformat() if device.warranty_until else None,
            "used_recently": True,
        },
    }
