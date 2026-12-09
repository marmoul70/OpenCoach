"""Météo prévue le jour d'une course et consignes associées.

Open-Meteo donne des prévisions horaires à 16 jours. Les heures sont
demandées dans le fuseau du lieu de course (départ à l'heure saisie,
sinon 8 h). Les prévisions sont gardées une heure en mémoire : la page
météo et le parcours (eau aux ravitaillements) les partagent. Les consignes sont des règles
fixes : hydratation selon la chaleur, vêtements selon le froid, la
pluie et le vent.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Any

import httpx

from opencoach.weather.activity_weather import summarize_hours

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"

# Horizon des prévisions Open-Meteo.
FORECAST_HORIZON_DAYS = 16
DEFAULT_START = time(8, 0)
DEFAULT_DURATION_MINUTES = 180
_HOURLY = (
    "temperature_2m",
    "apparent_temperature",
    "relative_humidity_2m",
    "precipitation",
    "precipitation_probability",
    "weather_code",
    "wind_speed_10m",
    "wind_direction_10m",
)
# Hydratation : plafond raisonnable par heure.
_MAX_FLUIDS_ML = 1000

Fetcher = Callable[[str, dict[str, Any]], dict[str, Any]]

_CACHE_SECONDS = 3600
_cache: dict[tuple, tuple[float, dict[str, Any] | None]] = {}


def clear_cache() -> None:
    _cache.clear()


class RaceWeatherError(RuntimeError):
    """Prévisions indisponibles."""


def _http_get(url: str, params: dict[str, Any]) -> dict[str, Any]:
    try:
        response = httpx.get(url, params=params, timeout=6.0)
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise RaceWeatherError("Open-Meteo est indisponible.") from exc


def geocode(name: str, *, fetch: Fetcher | None = None) -> tuple[float, float] | None:
    """Coordonnées d'un lieu (première réponse), ou None."""

    if not name.strip():
        return None
    payload = (fetch or _http_get)(GEOCODING_URL, {
        "name": name.strip(),
        "count": 1,
        "language": "fr",
        "format": "json",
    })
    results = payload.get("results")
    if not isinstance(results, list) or not results:
        return None
    first = results[0]
    latitude, longitude = first.get("latitude"), first.get("longitude")
    if not isinstance(latitude, (int, float)) or not isinstance(longitude, (int, float)):
        return None
    return float(latitude), float(longitude)


def race_forecast(
    *,
    latitude: float,
    longitude: float,
    race_date: date,
    duration_minutes: float | None,
    start_time: time | None = None,
    fetch: Fetcher | None = None,
) -> dict[str, Any] | None:
    """Conditions prévues pendant la course, ou None sans donnée."""

    if fetch is None:
        import time as clock

        key = (round(latitude, 2), round(longitude, 2), race_date, start_time, duration_minutes)
        cached = _cache.get(key)
        if cached is not None and clock.monotonic() - cached[0] < _CACHE_SECONDS:
            return cached[1]
        value = race_forecast(
            latitude=latitude, longitude=longitude, race_date=race_date,
            duration_minutes=duration_minutes, start_time=start_time, fetch=_http_get,
        )
        _cache[key] = (clock.monotonic(), value)
        return value

    start = datetime.combine(race_date, start_time or DEFAULT_START)
    end = start + timedelta(minutes=duration_minutes or DEFAULT_DURATION_MINUTES)
    payload = fetch(FORECAST_URL, {
        "latitude": round(latitude, 2),
        "longitude": round(longitude, 2),
        "hourly": ",".join(_HOURLY),
        "start_date": race_date.isoformat(),
        "end_date": end.date().isoformat(),
        # Heures locales du lieu de course.
        "timezone": "auto",
        "wind_speed_unit": "kmh",
    })
    hourly = payload.get("hourly")
    # summarize_hours compare des heures étiquetées UTC : les heures
    # locales et le créneau sont étiquetés de la même façon.
    summary = summarize_hours(
        hourly,
        start.replace(tzinfo=timezone.utc),
        end.replace(tzinfo=timezone.utc),
    )
    if summary is None:
        return None
    probabilities = _hour_values(hourly, "precipitation_probability", start, end)
    summary["precipitation_probability"] = max(probabilities) if probabilities else None
    summary["start_time"] = start.strftime("%H:%M")
    summary["end_time"] = end.strftime("%H:%M")
    return summary


def _hour_values(hourly: object, name: str, start: datetime, end: datetime) -> list[float]:
    if not isinstance(hourly, dict):
        return []
    times, series = hourly.get("time"), hourly.get(name)
    if not isinstance(times, list) or not isinstance(series, list):
        return []
    first = start.replace(minute=0)
    values = []
    for raw, value in zip(times, series):
        try:
            moment = datetime.fromisoformat(raw)
        except (TypeError, ValueError):
            continue
        if first <= moment <= end and isinstance(value, (int, float)):
            values.append(float(value))
    return values


@dataclass(frozen=True, slots=True)
class RaceWeatherAdvice:
    lines: tuple[str, ...]
    fluids_per_hour_ml: int | None


def heat_factor(temperature_max_c: float | None, humidity_percent: float | None) -> float:
    """Majoration de l'hydratation selon la chaleur (1 = aucune)."""

    if temperature_max_c is None:
        return 1.0
    factor = 1.0
    if temperature_max_c >= 28:
        factor = 1.5
    elif temperature_max_c >= 22:
        factor = 1.3
    elif temperature_max_c >= 17:
        factor = 1.15
    if factor > 1.0 and humidity_percent is not None and humidity_percent >= 70:
        factor += 0.1
    return factor


def heat_adjusted_fluids(
    weather: dict[str, Any] | None,
    usual_fluids_per_hour_ml: float | None,
) -> int | None:
    """Eau par heure majorée pour la chaleur prévue, ou None s'il ne fait pas chaud."""

    if not weather:
        return None
    factor = heat_factor(weather.get("temperature_max_c"), weather.get("humidity_percent"))
    if factor <= 1.0:
        return None
    base = usual_fluids_per_hour_ml or 500.0
    return int(min(_MAX_FLUIDS_ML, round(base * factor / 50) * 50))


def race_weather_advice(
    weather: dict[str, Any],
    *,
    usual_fluids_per_hour_ml: float | None,
) -> RaceWeatherAdvice:
    """Consignes d'hydratation et d'équipement pour la météo prévue."""

    lines: list[str] = []
    high = weather.get("temperature_max_c")
    low = weather.get("temperature_min_c")
    feels = weather.get("apparent_temperature_c")
    wind = weather.get("wind_speed_kmh")
    rain = weather.get("precipitation_mm")
    rain_chance = weather.get("precipitation_probability")

    fluids = heat_adjusted_fluids(weather, usual_fluids_per_hour_ml)
    if fluids is not None:
        usual = (
            f" (au lieu de {usual_fluids_per_hour_ml:.0f})"
            if usual_fluids_per_hour_ml
            else ""
        )
        lines.append(
            f"Chaleur jusqu'à {high:.0f} °C : vise environ {fluids} ml par heure"
            f"{usual}, avec du sel, et pars moins vite."
        )
        if high is not None and high >= 25:
            lines.append("Casquette, lunettes et crème solaire ; mouille la nuque aux ravitaillements.")
    if low is not None and (low <= 5 or (feels is not None and feels <= 3)):
        lines.append(
            f"Froid au départ ({low:.0f} °C) : manches longues ou manchettes, gants et bonnet "
            "léger que tu pourras ranger."
        )
    if (rain is not None and rain >= 1) or (rain_chance is not None and rain_chance >= 60):
        lines.append("Pluie probable : veste imperméable dans le sac et chaussures à bonne accroche.")
    if wind is not None and wind >= 30:
        lines.append(f"Vent soutenu ({wind:.0f} km/h) : coupe-vent pour les crêtes et les passages exposés.")
    if not lines:
        lines.append("Conditions clémentes : garde ton hydratation et ta tenue habituelles.")
    return RaceWeatherAdvice(lines=tuple(lines), fluids_per_hour_ml=fluids)
