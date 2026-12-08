"""Montées, descentes et meilleurs efforts d'une sortie.

Calculés à partir des flux (distance, temps, altitude, FC, puissance),
quel que soit le fournisseur. Règles déterministes :

- l'altitude est lissée sur ±``SMOOTHING_METERS`` puis découpée en
  pentes par hystérésis (une contre-pente de moins de
  ``REVERSAL_METERS`` ne coupe pas une montée) ;
- une montée (ou descente) compte à partir de ``MIN_ELEVATION_METERS``
  de dénivelé et ``MIN_GRADE_PERCENT`` de pente moyenne ;
- les meilleurs efforts sont les fenêtres glissantes les plus rapides
  sur des distances repères (course) ou les meilleures puissances
  moyennes sur des durées repères.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from opencoach.models import ActivityDetail
from opencoach.models.activity_detail import normalize_stream_number

SMOOTHING_METERS = 50
REVERSAL_METERS = 10
MIN_ELEVATION_METERS = 25
MIN_GRADE_PERCENT = 3
MAX_SAMPLE_GAP_SECONDS = 10
# Les replats aux extrémités d'une pente (moins de 1 m d'écart) en sont retirés.
TRIM_METERS = 1

BEST_DISTANCES: tuple[tuple[str, float], ...] = (
    ("400 m", 400),
    ("1 km", 1000),
    ("5 km", 5000),
    ("10 km", 10000),
    ("Semi", 21097.5),
    ("Marathon", 42195),
)
BEST_POWER_DURATIONS: tuple[tuple[str, int], ...] = (
    ("1 min", 60),
    ("5 min", 300),
    ("20 min", 1200),
    ("1 h", 3600),
)

_RUNNING_HINTS = ("run", "course", "trail", "piste", "marche", "walk", "hike", "randonn")


def is_running_sport(sport_type: str | None) -> bool:
    name = (sport_type or "").lower()
    return any(hint in name for hint in _RUNNING_HINTS)


@dataclass(frozen=True, slots=True)
class _Sample:
    index: int
    distance: float
    time: float
    altitude: float | None


def _values(stream) -> list[float | None]:
    if stream is None:
        return []
    return [normalize_stream_number(value) for value in stream.data]


def _at(values: list[float | None], index: int) -> float | None:
    return values[index] if index < len(values) else None


def _samples(detail: ActivityDetail) -> list[_Sample]:
    """Points avec distance et temps, distance croissante."""

    times = _values(detail.streams.time)
    distances = _values(detail.streams.distance)
    altitudes = _values(detail.streams.altitude)
    samples: list[_Sample] = []
    for index, time in enumerate(times):
        distance = _at(distances, index)
        if time is None or distance is None:
            continue
        if samples and (distance < samples[-1].distance or time < samples[-1].time):
            continue
        samples.append(_Sample(index, distance, time, _at(altitudes, index)))
    return samples


# ----------------------------------------------------------------------
# Montées et descentes
# ----------------------------------------------------------------------


def _smoothed_altitudes(samples: list[_Sample]) -> list[float]:
    """Moyenne glissante de l'altitude sur ±SMOOTHING_METERS."""

    result: list[float] = []
    low = high = 0
    total = 0.0
    count = 0
    for sample in samples:
        while high < len(samples) and samples[high].distance <= sample.distance + SMOOTHING_METERS:
            total += samples[high].altitude  # type: ignore[operator]
            count += 1
            high += 1
        while samples[low].distance < sample.distance - SMOOTHING_METERS:
            total -= samples[low].altitude  # type: ignore[operator]
            count -= 1
            low += 1
        result.append(total / count)
    return result


def _pivots(altitudes: list[float]) -> list[int]:
    """Indices des creux et sommets (hystérésis de REVERSAL_METERS)."""

    pivots = [0]
    direction = 0
    low = high = extreme = 0
    for index, value in enumerate(altitudes):
        if direction == 0:
            # Sens pas encore établi : on suit le plus bas et le plus haut.
            if value > altitudes[high]:
                high = index
            if value < altitudes[low]:
                low = index
            if altitudes[high] - altitudes[low] >= REVERSAL_METERS:
                direction = 1 if low < high else -1
                turn, extreme = (low, high) if direction == 1 else (high, low)
                if turn != pivots[-1]:
                    pivots.append(turn)
            continue
        if (value - altitudes[extreme]) * direction >= 0:
            extreme = index
        elif abs(altitudes[extreme] - value) >= REVERSAL_METERS:
            pivots.append(extreme)
            direction = -direction
            extreme = index
    if direction != 0 and extreme != pivots[-1]:
        pivots.append(extreme)
    return pivots


def detect_climbs(detail: ActivityDetail | None) -> list[dict[str, Any]]:
    """Montées et descentes marquantes, dans l'ordre du parcours."""

    if detail is None:
        return []
    samples = [sample for sample in _samples(detail) if sample.altitude is not None]
    if len(samples) < 10:
        return []
    altitudes = _smoothed_altitudes(samples)
    heart_rates = _values(detail.streams.heartrate)
    adjusted = _values(detail.streams.grade_adjusted_speed)

    segments: list[dict[str, Any]] = []
    pivots = _pivots(altitudes)
    for start, end in zip(pivots, pivots[1:]):
        start, end = _trim(altitudes, start, end)
        first, last = samples[start], samples[end]
        distance = last.distance - first.distance
        elevation = altitudes[end] - altitudes[start]
        if distance <= 0 or abs(elevation) < MIN_ELEVATION_METERS:
            continue
        grade = elevation / distance * 100
        if abs(grade) < MIN_GRADE_PERCENT:
            continue
        duration = last.time - first.time
        climbing = elevation > 0
        window = range(first.index, last.index + 1)
        adjusted_speed = _time_weighted_mean(samples[start:end + 1], adjusted)
        segments.append({
            "kind": "climb" if climbing else "descent",
            "start_distance_m": round(first.distance),
            "end_distance_m": round(last.distance),
            "distance_m": round(distance),
            "elevation_m": round(abs(elevation)),
            "grade_percent": round(grade, 1),
            "duration_seconds": round(duration),
            "pace_seconds_per_km": round(duration / distance * 1000) if duration > 0 else None,
            "adjusted_pace_seconds_per_km": round(1000 / adjusted_speed) if adjusted_speed and adjusted_speed >= 0.5 else None,
            # Vitesse ascensionnelle (VAM), en mètres par heure.
            "vertical_speed_m_per_hour": round(abs(elevation) / duration * 3600) if duration > 0 and climbing else None,
            "average_heart_rate": _mean_heart_rate(heart_rates, window),
        })
    return segments


def _trim(altitudes: list[float], start: int, end: int) -> tuple[int, int]:
    """Retire les replats en début et en fin de pente."""

    base, top = altitudes[start], altitudes[end]
    direction = 1 if top >= base else -1
    # Début : dernier point encore à moins de TRIM_METERS du point bas.
    while start < end and (altitudes[start + 1] - base) * direction < TRIM_METERS:
        start += 1
    # Fin : premier point à moins de TRIM_METERS du sommet.
    while end > start and (top - altitudes[end - 1]) * direction < TRIM_METERS:
        end -= 1
    return start, end


def _time_weighted_mean(samples: list[_Sample], values: list[float | None]) -> float | None:
    total = weight = 0.0
    for current, following in zip(samples, samples[1:]):
        value = _at(values, current.index)
        gap = following.time - current.time
        if value is None or gap <= 0 or gap > MAX_SAMPLE_GAP_SECONDS:
            continue
        total += value * gap
        weight += gap
    return total / weight if weight > 0 else None


def _mean_heart_rate(heart_rates: list[float | None], window: range) -> int | None:
    selected = [value for index in window if (value := _at(heart_rates, index)) is not None]
    return round(sum(selected) / len(selected)) if selected else None


# ----------------------------------------------------------------------
# Meilleurs efforts
# ----------------------------------------------------------------------


def best_efforts(detail: ActivityDetail | None, sport_type: str | None) -> dict[str, list[dict[str, Any]]]:
    """Meilleurs temps sur distances repères et meilleures puissances."""

    if detail is None:
        return {"distances": [], "power": []}
    samples = _samples(detail)
    heart_rates = _values(detail.streams.heartrate)
    distances: list[dict[str, Any]] = []
    if is_running_sport(sport_type) and len(samples) >= 2:
        total = samples[-1].distance - samples[0].distance
        for label, target in BEST_DISTANCES:
            if target > total:
                break
            effort = _fastest_window(samples, target)
            if effort is None:
                continue
            duration, start, end = effort
            distances.append({
                "label": label,
                "distance_m": target,
                "duration_seconds": round(duration),
                "pace_seconds_per_km": round(duration / target * 1000),
                "start_distance_m": round(samples[start].distance),
                "average_heart_rate": _mean_heart_rate(heart_rates, range(samples[start].index, samples[end].index + 1)),
            })
    return {"distances": distances, "power": _best_power(detail)}


def _fastest_window(samples: list[_Sample], target: float) -> tuple[float, int, int] | None:
    """Temps le plus court pour couvrir ``target`` mètres (fenêtre glissante).

    Le départ est interpolé entre deux points pour couvrir exactement la
    distance visée.
    """

    best: tuple[float, int, int] | None = None
    start = 0
    for end in range(1, len(samples)):
        reach = samples[end].distance - target
        if reach < samples[0].distance:
            continue
        while start + 1 < end and samples[start + 1].distance <= reach:
            start += 1
        before, after = samples[start], samples[start + 1]
        span = after.distance - before.distance
        ratio = (reach - before.distance) / span if span > 0 else 0.0
        begin = before.time + ratio * (after.time - before.time)
        duration = samples[end].time - begin
        if duration > 0 and (best is None or duration < best[0]):
            best = (duration, start, end)
    return best


def _best_power(detail: ActivityDetail) -> list[dict[str, Any]]:
    times = _values(detail.streams.time)
    watts = _values(detail.streams.watts)
    points = [
        (time, power)
        for time, power in zip(times, watts)
        if time is not None and power is not None
    ]
    if len(points) < 2:
        return []
    # Énergie cumulée (pauses comptées à 0 W, comme le compteur de la montre).
    cumulative = [0.0]
    for (time, power), (following, _) in zip(points, points[1:]):
        gap = following - time
        cumulative.append(cumulative[-1] + (power * gap if 0 < gap <= MAX_SAMPLE_GAP_SECONDS else 0.0))
    total = points[-1][0] - points[0][0]

    result = []
    for label, duration in BEST_POWER_DURATIONS:
        if duration > total:
            break
        best = 0.0
        start = 0
        for end in range(1, len(points)):
            while points[end][0] - points[start + 1][0] >= duration:
                start += 1
            elapsed = points[end][0] - points[start][0]
            if elapsed >= duration:
                best = max(best, (cumulative[end] - cumulative[start]) / elapsed)
        if best > 0:
            result.append({"label": label, "duration_seconds": duration, "watts": round(best)})
    return result
