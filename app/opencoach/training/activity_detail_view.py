"""Vue détaillée d'une sortie : tours, temps par zone FC et courbe.

Calculée à partir des flux (COROS via le fichier FIT, ou
Intervals.icu), sans dépendre du fournisseur.
"""

from __future__ import annotations

from typing import Any

from opencoach.models import ActivityDetail
from opencoach.models.activity_detail import normalize_stream_number

ZONE_NAMES = ("z1", "z2", "z3", "z4", "z5")

# Au-delà, l'écart entre deux mesures est une pause (montre arrêtée).
MAX_SAMPLE_GAP_SECONDS = 10

CHART_POINTS = 400

# En dessous (≈ 33 min/km), la sortie est considérée à l'arrêt.
MIN_MOVING_SPEED_MPS = 0.5


def build_activity_detail_view(
    detail: ActivityDetail | None,
    heart_rate_zones: dict[str, Any] | None,
) -> dict[str, Any]:
    """Résumé affichable du détail d'une activité."""

    if detail is None:
        return {
            "available": False,
            "laps": [],
            "heart_rate_zones": [],
            "chart": [],
        }

    return {
        "available": True,
        "laps": [_lap(interval) for interval in detail.intervals],
        "heart_rate_zones": time_in_heart_rate_zones(detail, heart_rate_zones),
        "chart": build_chart(detail),
    }


def _lap(interval) -> dict[str, Any]:
    return {
        "label": interval.label,
        "type": interval.interval_type,
        "distance_m": interval.distance_m,
        "moving_time_seconds": interval.moving_time_seconds,
        "elapsed_time_seconds": interval.elapsed_time_seconds,
        "average_speed_mps": interval.average_speed_mps,
        "average_heart_rate": interval.average_heart_rate,
        "max_heart_rate": interval.max_heart_rate,
        "average_cadence": interval.average_cadence,
        "elevation_gain_m": interval.elevation_gain_m,
    }


def _values(stream) -> list[float | None]:
    if stream is None:
        return []
    return [normalize_stream_number(value) for value in stream.data]


def _zone_limits(heart_rate_zones: dict[str, Any] | None) -> list[tuple[str, int]]:
    limits: list[tuple[str, int]] = []
    for name in ZONE_NAMES:
        raw = (heart_rate_zones or {}).get(name)
        maximum = raw.get("max_bpm") if isinstance(raw, dict) else None
        if isinstance(maximum, (int, float)) and not isinstance(maximum, bool):
            limits.append((name, int(maximum)))
    return limits


def time_in_heart_rate_zones(
    detail: ActivityDetail,
    heart_rate_zones: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """Secondes passées dans chaque zone FC du profil."""

    limits = _zone_limits(heart_rate_zones)
    times = _values(detail.streams.time)
    heart_rates = _values(detail.streams.heartrate)
    if not limits or len(times) < 2 or len(heart_rates) != len(times):
        return []

    seconds = {name: 0.0 for name, _ in limits}
    for index in range(len(times) - 1):
        heart_rate = heart_rates[index]
        start, end = times[index], times[index + 1]
        if heart_rate is None or start is None or end is None:
            continue
        gap = end - start
        if gap <= 0 or gap > MAX_SAMPLE_GAP_SECONDS:
            continue
        zone = next(
            (name for name, maximum in limits if heart_rate <= maximum),
            limits[-1][0],
        )
        seconds[zone] += gap

    total = sum(seconds.values())
    if total <= 0:
        return []

    result = []
    previous_max: int | None = None
    for name, maximum in limits:
        result.append({
            "zone": name.upper(),
            "min_bpm": previous_max + 1 if previous_max is not None else None,
            "max_bpm": maximum,
            "seconds": int(round(seconds[name])),
            "percent": round(seconds[name] * 100 / total, 1),
        })
        previous_max = maximum
    return result


def build_chart(detail: ActivityDetail) -> list[dict[str, Any]]:
    """Courbe FC / allure échantillonnée (≈ ``CHART_POINTS`` points)."""

    times = _values(detail.streams.time)
    if not times:
        return []
    heart_rates = _values(detail.streams.heartrate)
    speeds = _values(detail.streams.velocity_smooth)
    distances = _values(detail.streams.distance)
    altitudes = _values(detail.streams.altitude)
    latitudes = _values(detail.streams.latitude)
    longitudes = _values(detail.streams.longitude)
    cadences = _values(detail.streams.cadence)
    watts = _values(detail.streams.watts)
    adjusted = _values(detail.streams.grade_adjusted_speed)
    # Certaines sources donnent la cadence par jambe (≈ 85) : la doubler.
    typical_cadence = _median(cadences)
    cadence_factor = 2 if typical_cadence is not None and typical_cadence < 120 else 1
    count = len(times)
    step = max(1, count // CHART_POINTS)

    points = []
    for start in range(0, count, step):
        window = range(start, min(start + step, count))
        time = times[start]
        if time is None:
            continue
        heart_rate = _mean(heart_rates, window)
        speed = _mean(speeds, window)
        altitude = _mean(altitudes, window)
        latitude, longitude = _position(latitudes, longitudes, window)
        cadence = _mean(cadences, window)
        power = _mean(watts, window)
        adjusted_speed = _mean(adjusted, window)
        points.append({
            "time_seconds": int(time),
            "distance_m": _at(distances, start),
            "altitude_m": round(altitude, 1) if altitude is not None else None,
            "latitude": latitude,
            "longitude": longitude,
            "heart_rate": round(heart_rate) if heart_rate is not None else None,
            "pace_seconds_per_km": (
                round(1000 / speed)
                if speed is not None and speed >= MIN_MOVING_SPEED_MPS
                else None
            ),
            "adjusted_pace_seconds_per_km": (
                round(1000 / adjusted_speed)
                if adjusted_speed is not None and adjusted_speed >= MIN_MOVING_SPEED_MPS
                else None
            ),
            "cadence": round(cadence * cadence_factor) if cadence else None,
            "power": round(power) if power is not None else None,
        })
    return points


def _median(values: list[float | None]) -> float | None:
    selected = sorted(value for value in values if value)
    return selected[len(selected) // 2] if selected else None


def _position(
    latitudes: list[float | None],
    longitudes: list[float | None],
    window: range,
) -> tuple[float | None, float | None]:
    """Premier point GPS valide de la fenêtre."""
    for index in window:
        if index < len(latitudes) and index < len(longitudes):
            latitude, longitude = latitudes[index], longitudes[index]
            if latitude is not None and longitude is not None:
                return latitude, longitude
    return None, None


def first_position(detail: ActivityDetail | None) -> tuple[float, float] | None:
    """Point de départ GPS de la sortie."""
    if detail is None:
        return None
    latitudes = _values(detail.streams.latitude)
    longitudes = _values(detail.streams.longitude)
    latitude, longitude = _position(latitudes, longitudes, range(len(latitudes)))
    if latitude is None or longitude is None:
        return None
    return latitude, longitude


def _mean(values: list[float | None], window: range) -> float | None:
    if not values:
        return None
    selected = [
        values[index]
        for index in window
        if index < len(values) and values[index] is not None
    ]
    if not selected:
        return None
    return sum(selected) / len(selected)


def _at(values: list[float | None], index: int) -> float | None:
    if index >= len(values):
        return None
    value = values[index]
    return round(value) if value is not None else None
