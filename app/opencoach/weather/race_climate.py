"""Météo habituelle à la date d'une course, avant l'horizon des prévisions.

Open-Meteo garde l'historique quotidien (archive) : on relève, sur les
5 dernières années, les jours de la même période (date de course ± 7 j).
Résumé : températures minimales et maximales moyennes, part des jours de
pluie, vent maximal moyen, et quelques consignes de tenue. Gardé en
mémoire 24 h. Les vraies prévisions prennent le relais à J-16.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from opencoach.weather.race_weather import Fetcher, _http_get

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
YEARS = 5
WINDOW_DAYS = 7
_CACHE_SECONDS = 86400
_cache: dict[tuple, tuple[float, dict[str, Any] | None]] = {}

_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)


def clear_cache() -> None:
    _cache.clear()


def _same_day(day: date, year: int) -> date:
    try:
        return day.replace(year=year)
    except ValueError:  # 29 février
        return day.replace(year=year, day=28)


def _period_label(day: date) -> str:
    part = "début" if day.day <= 10 else "mi" if day.day <= 20 else "fin"
    month = _MONTHS[day.month - 1]
    return f"{part}-{month}" if part == "mi" else f"{part} {month}"


def race_climate(
    *,
    latitude: float,
    longitude: float,
    race_date: date,
    fetch: Fetcher | None = None,
) -> dict[str, Any] | None:
    """Normales de la période ({temperature_min_c, temperature_max_c, rain_day_share, wind_max_kmh, years, period}) ou None."""

    if fetch is None:
        import time as clock

        key = (round(latitude, 2), round(longitude, 2), race_date)
        cached = _cache.get(key)
        if cached is not None and clock.monotonic() - cached[0] < _CACHE_SECONDS:
            return cached[1]
        value = race_climate(latitude=latitude, longitude=longitude, race_date=race_date, fetch=_http_get)
        _cache[key] = (clock.monotonic(), value)
        return value

    # Dernière année complète avant la course.
    last_year = min(race_date.year - 1, date.today().year - 1)
    start = _same_day(race_date, last_year - YEARS + 1) - timedelta(days=WINDOW_DAYS)
    end = _same_day(race_date, last_year) + timedelta(days=WINDOW_DAYS)
    payload = fetch(ARCHIVE_URL, {
        "latitude": round(latitude, 2),
        "longitude": round(longitude, 2),
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
        "timezone": "auto",
        "wind_speed_unit": "kmh",
    })
    daily = payload.get("daily") if isinstance(payload, dict) else None
    if not isinstance(daily, dict) or not isinstance(daily.get("time"), list):
        return None

    windows = [
        (_same_day(race_date, year) - timedelta(days=WINDOW_DAYS), _same_day(race_date, year) + timedelta(days=WINDOW_DAYS))
        for year in range(last_year - YEARS + 1, last_year + 1)
    ]
    tmax: list[float] = []
    tmin: list[float] = []
    rain: list[float] = []
    wind: list[float] = []
    for index, raw in enumerate(daily["time"]):
        try:
            day = date.fromisoformat(str(raw))
        except ValueError:
            continue
        if not any(low <= day <= high for low, high in windows):
            continue
        for name, target in (
            ("temperature_2m_max", tmax), ("temperature_2m_min", tmin),
            ("precipitation_sum", rain), ("wind_speed_10m_max", wind),
        ):
            values = daily.get(name)
            if isinstance(values, list) and index < len(values) and isinstance(values[index], (int, float)):
                target.append(float(values[index]))
    if len(tmax) < 10 or len(tmin) < 10:
        return None

    return {
        "period": _period_label(race_date),
        "years": YEARS,
        "temperature_min_c": round(sum(tmin) / len(tmin)),
        "temperature_max_c": round(sum(tmax) / len(tmax)),
        "coldest_c": round(min(tmin)),
        "hottest_c": round(max(tmax)),
        "rain_day_share": round(sum(1 for value in rain if value >= 1) / len(rain), 2) if rain else None,
        "wind_max_kmh": round(sum(wind) / len(wind)) if wind else None,
    }


def _rain_text(share: float) -> str:
    if share < 0.15:
        return "pluie rare"
    if share < 0.3:
        return "pluie environ 1 jour sur 5"
    if share < 0.45:
        return "pluie environ 1 jour sur 3"
    if share < 0.65:
        return "pluie 1 jour sur 2"
    return "pluie la plupart des jours"


def race_climate_lines(climate: dict[str, Any]) -> list[str]:
    """Résumé et consignes de tenue d'après les normales."""

    parts = [
        f"{climate['period'][:1].upper()}{climate['period'][1:]}, sur les {climate['years']} dernières années : "
        f"{climate['temperature_min_c']} à {climate['temperature_max_c']} °C en moyenne"
    ]
    if climate.get("rain_day_share") is not None:
        parts.append(_rain_text(climate["rain_day_share"]))
    if climate.get("wind_max_kmh") is not None:
        parts.append(f"vent jusqu'à {climate['wind_max_kmh']} km/h")
    lines = [", ".join(parts) + "."]
    lines.append(
        f"Extrêmes relevés : {climate['coldest_c']} °C au plus froid, "
        f"{climate['hottest_c']} °C au plus chaud."
    )
    if climate["temperature_min_c"] <= 5 or climate["coldest_c"] <= 0:
        lines.append("Froid probable au départ : gants, bonnet et couche chaude dans le sac.")
    if climate["temperature_max_c"] >= 25 or climate["hottest_c"] >= 30:
        lines.append("Chaleur possible : casquette, crème solaire et plus d'eau entre les ravitos.")
    if (climate.get("rain_day_share") or 0) >= 0.3:
        lines.append("Pluie fréquente à cette période : veste imperméable indispensable.")
    lines.append("Les vraies prévisions arrivent 16 jours avant la course.")
    return lines
