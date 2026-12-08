"""Météo pendant une sortie passée (Open-Meteo, sans clé).

Les sorties récentes sont lues dans l'API de prévision (qui garde les
derniers mois), les plus anciennes dans l'archive. Les heures sont
demandées en UTC, comme ``Activity.start_at``. Une sortie passée ne
change plus : le résultat est gardé en mémoire.
"""

from __future__ import annotations

import math
from collections import Counter
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"

# L'archive n'est complète qu'après quelques jours.
ARCHIVE_AFTER_DAYS = 7
HOURLY = (
    "temperature_2m",
    "apparent_temperature",
    "relative_humidity_2m",
    "precipitation",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m",
)
_CACHE: dict[tuple, dict[str, Any]] = {}
_CACHE_SIZE = 256

Fetcher = Callable[[str, dict[str, Any]], dict[str, Any]]


class ActivityWeatherError(RuntimeError):
    """Météo de la sortie indisponible."""


def _http_get(url: str, params: dict[str, Any]) -> dict[str, Any]:
    try:
        response = httpx.get(url, params=params, timeout=6.0)
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise ActivityWeatherError("Open-Meteo est indisponible.") from exc


def activity_weather(
    *,
    latitude: float,
    longitude: float,
    start_at: datetime,
    duration_seconds: int,
    now: datetime | None = None,
    fetch: Fetcher | None = None,
) -> dict[str, Any] | None:
    """Conditions moyennes pendant la sortie, ou ``None`` sans donnée."""

    start = start_at.replace(tzinfo=timezone.utc) if start_at.tzinfo is None else start_at
    end = start + timedelta(seconds=max(0, duration_seconds))
    lat, lng = round(latitude, 2), round(longitude, 2)
    key = (lat, lng, start.replace(minute=0, second=0, microsecond=0), end.replace(minute=0, second=0, microsecond=0))
    if key in _CACHE:
        return _CACHE[key]

    moment = now or datetime.now(timezone.utc)
    url = ARCHIVE_URL if moment - start > timedelta(days=ARCHIVE_AFTER_DAYS) else FORECAST_URL
    payload = (fetch or _http_get)(url, {
        "latitude": lat,
        "longitude": lng,
        "hourly": ",".join(HOURLY),
        "start_date": start.date().isoformat(),
        "end_date": end.date().isoformat(),
        "timezone": "UTC",
        "wind_speed_unit": "kmh",
    })
    result = summarize_hours(payload.get("hourly"), start, end)
    if result is not None:
        if len(_CACHE) >= _CACHE_SIZE:
            _CACHE.pop(next(iter(_CACHE)))
        _CACHE[key] = result
    return result


def summarize_hours(
    hourly: object,
    start: datetime,
    end: datetime,
) -> dict[str, Any] | None:
    if not isinstance(hourly, dict) or not isinstance(hourly.get("time"), list):
        return None

    first_hour = start.replace(minute=0, second=0, microsecond=0)
    selected: list[int] = []
    for index, raw in enumerate(hourly["time"]):
        try:
            moment = datetime.fromisoformat(raw).replace(tzinfo=timezone.utc)
        except (TypeError, ValueError):
            continue
        if first_hour <= moment <= end:
            selected.append(index)
    if not selected:
        return None

    def values(name: str) -> list[float]:
        series = hourly.get(name)
        if not isinstance(series, list):
            return []
        return [
            float(series[index])
            for index in selected
            if index < len(series) and isinstance(series[index], (int, float))
        ]

    def mean(name: str, digits: int = 1) -> float | None:
        items = values(name)
        return round(sum(items) / len(items), digits) if items else None

    temperatures = values("temperature_2m")
    if not temperatures:
        return None
    codes = [int(code) for code in values("weather_code")]
    precipitation = values("precipitation")
    return {
        "temperature_c": mean("temperature_2m"),
        "temperature_min_c": round(min(temperatures), 1),
        "temperature_max_c": round(max(temperatures), 1),
        "apparent_temperature_c": mean("apparent_temperature"),
        "humidity_percent": mean("relative_humidity_2m", 0),
        "precipitation_mm": round(sum(precipitation), 1) if precipitation else None,
        "wind_speed_kmh": mean("wind_speed_10m", 0),
        "wind_direction_deg": _circular_mean(values("wind_direction_10m")),
        # Code le plus fréquent ; à égalité, le plus marqué (pluie > nuages).
        "weather_code": max(Counter(codes).items(), key=lambda item: (item[1], item[0]))[0] if codes else None,
    }


def _circular_mean(angles: list[float]) -> float | None:
    """Moyenne d'angles (350° et 10° donnent 0°, pas 180°)."""

    if not angles:
        return None
    sin_sum = sum(math.sin(math.radians(angle)) for angle in angles)
    cos_sum = sum(math.cos(math.radians(angle)) for angle in angles)
    if abs(sin_sum) < 1e-9 and abs(cos_sum) < 1e-9:
        return None
    return round(math.degrees(math.atan2(sin_sum, cos_sum))) % 360


def clear_cache() -> None:
    _CACHE.clear()
