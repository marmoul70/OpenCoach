"""Comparer deux sorties côte à côte, au fil de la distance (règles pures).

Chaque sortie est relue tous les 100 m : temps écoulé, allure sur 200 m, fréquence
cardiaque. L'écart de temps n'a de sens que sur le même parcours ; ailleurs on
compare seulement les allures et le cœur.
"""

from __future__ import annotations

import math

from bisect import bisect_left
from dataclasses import dataclass

STEP_M = 100.0
PACE_WINDOW_M = 100.0  # de part et d'autre : allure sur 200 m
# Plus lent que 20 min/km : arrêt, pas une allure.
MAX_PACE_S_PER_KM = 1200.0
STOPPED_SPEED_MS = 0.5


@dataclass(frozen=True, slots=True)
class Series:
    distances_m: tuple[float, ...]
    times_s: tuple[float, ...]
    heart_rates: tuple[float | None, ...] = ()


@dataclass(frozen=True, slots=True)
class ComparePoint:
    km: float
    pace_a: float | None
    pace_b: float | None
    hr_a: float | None
    hr_b: float | None
    # Secondes d'avance de A sur B à cette distance (positif : A en avance).
    gap_s: float | None


def clean_series(distances, times, heart_rates=None) -> Series | None:
    """Points croissants en distance et en temps ; None s'il en reste trop peu."""

    out_d, out_t, out_h = [], [], []
    hrs = list(heart_rates or [])
    for index, (distance, time) in enumerate(zip(distances or (), times or ())):
        if distance is None or time is None:
            continue
        if out_d and (distance < out_d[-1] or time < out_t[-1]):
            continue
        out_d.append(float(distance))
        out_t.append(float(time))
        value = hrs[index] if index < len(hrs) else None
        out_h.append(float(value) if value and 40 <= value <= 230 else None)
    if len(out_d) < 10 or out_d[-1] - out_d[0] < 500:
        return None
    return Series(tuple(out_d), tuple(_moving_clock(out_d, out_t)), tuple(out_h))


def _moving_clock(distances: list[float], times: list[float]) -> list[float]:
    """Temps en mouvement : les arrêts (moins de 0,5 m/s) ne comptent pas, comme le temps de la montre."""

    clock = [0.0]
    for index in range(1, len(times)):
        elapsed = times[index] - times[index - 1]
        moved = distances[index] - distances[index - 1]
        clock.append(clock[-1] + (elapsed if elapsed > 0 and moved / elapsed >= STOPPED_SPEED_MS else 0.0))
    return clock


def _time_at(series: Series, meters: float) -> float | None:
    distances = series.distances_m
    if meters < distances[0] or meters > distances[-1]:
        return None
    index = bisect_left(distances, meters)
    if distances[index] == meters or index == 0:
        return series.times_s[index]
    d0, d1 = distances[index - 1], distances[index]
    t0, t1 = series.times_s[index - 1], series.times_s[index]
    return t0 + (t1 - t0) * (meters - d0) / (d1 - d0)


def _hr_at(series: Series, meters: float) -> float | None:
    if not series.heart_rates:
        return None
    low = bisect_left(series.distances_m, meters - STEP_M / 2)
    high = bisect_left(series.distances_m, meters + STEP_M / 2)
    values = [value for value in series.heart_rates[low:high] if value]
    return round(sum(values) / len(values)) if values else None


def _pace_at(series: Series, meters: float) -> float | None:
    start = _time_at(series, max(series.distances_m[0], meters - PACE_WINDOW_M))
    end = _time_at(series, min(series.distances_m[-1], meters + PACE_WINDOW_M))
    span = min(series.distances_m[-1], meters + PACE_WINDOW_M) - max(series.distances_m[0], meters - PACE_WINDOW_M)
    if start is None or end is None or span <= 0:
        return None
    pace = (end - start) / (span / 1000)
    return round(pace, 1) if 0 < pace <= MAX_PACE_S_PER_KM else None


def compare_series(a: Series, b: Series, *, same_route: bool) -> list[ComparePoint]:
    """Points tous les 100 m sur la distance commune aux deux sorties."""

    length = min(a.distances_m[-1] - a.distances_m[0], b.distances_m[-1] - b.distances_m[0])
    points: list[ComparePoint] = []
    meters = 0.0
    while meters <= length:
        at_a, at_b = a.distances_m[0] + meters, b.distances_m[0] + meters
        time_a, time_b = _time_at(a, at_a), _time_at(b, at_b)
        gap = None
        if same_route and time_a is not None and time_b is not None:
            gap = round((time_b - b.times_s[0]) - (time_a - a.times_s[0]), 1)
        points.append(ComparePoint(
            km=round(meters / 1000, 2),
            pace_a=_pace_at(a, at_a), pace_b=_pace_at(b, at_b),
            hr_a=_hr_at(a, at_a), hr_b=_hr_at(b, at_b),
            gap_s=gap,
        ))
        meters += STEP_M
    return points


def duration_text(seconds: float) -> str:
    seconds = round(abs(seconds))
    hours, rest = divmod(seconds, 3600)
    minutes, secs = divmod(rest, 60)
    if hours:
        return f"{hours} h {minutes:02d}"
    if minutes:
        return f"{minutes} min {secs:02d}" if secs else f"{minutes} min"
    return f"{secs} s"


def compare_summary(
    *,
    same_route: bool,
    time_a: float | None,
    time_b: float | None,
    hr_a: float | None,
    hr_b: float | None,
    biggest_segment: tuple[str, float] | None = None,
) -> str:
    """Une ou deux phrases : qui est plus rapide, à quel prix cardiaque, où l'écart se fait.

    A = la sortie ouverte, B = celle choisie pour comparer.
    """

    parts: list[str] = []
    if same_route and time_a and time_b:
        delta = time_b - time_a
        if abs(delta) < max(10.0, time_a * 0.005):
            parts.append("Même temps à quelques secondes près sur ce parcours.")
        else:
            faster = "plus rapide" if delta > 0 else "plus lente"
            parts.append(f"Sur ce parcours, cette sortie est {duration_text(delta)} {faster} que l'autre.")
    elif not same_route and biggest_segment is not None:
        parts.append("Parcours en partie communs : regarde les montées et descentes que tu as faites les deux fois.")
    elif not same_route:
        parts.append("Parcours différents : compare surtout l'allure et le cœur au fil des kilomètres.")
    if hr_a and hr_b:
        gap = round(hr_a - hr_b)
        if abs(gap) >= 3:
            parts.append(f"Cœur moyen {abs(gap)} bpm plus {'haut' if gap > 0 else 'bas'}.")
        else:
            parts.append("Cœur moyen à peu près le même.")
        if same_route and time_a and time_b and time_b - time_a > 10 and gap <= -3:
            parts.append("Plus vite avec un cœur plus bas : c'est un progrès.")
    if biggest_segment is not None:
        name, delta = biggest_segment
        if abs(delta) >= 10:
            verb = "gagne" if delta > 0 else "perd"
            parts.append(f"Le plus gros écart se fait {name} : cette sortie y {verb} {duration_text(delta)}.")
    return " ".join(parts)


# --- Sorties comparables ----------------------------------------------------
# Comparer n'a de sens que sur la même trace et une longueur proche (demande de
# l'athlète : 5 km face à 2 h sur un autre parcours ne dit rien).
COMPARABLE_DISTANCE_RATIO = 0.25
COMPARABLE_OVERLAP = 0.7
OVERLAP_TOLERANCE_M = 60.0
_SAMPLE_STEP_M = 100.0
_CELL_DEG = 0.001


def comparable_length(distance_a_m: float | None, distance_b_m: float | None) -> bool:
    if not distance_a_m or not distance_b_m:
        return False
    return abs(distance_b_m - distance_a_m) <= COMPARABLE_DISTANCE_RATIO * distance_a_m


def _samples(latitudes, longitudes, distances) -> list[tuple[float, float]]:
    points: list[tuple[float, float]] = []
    next_at = None
    for lat, lon, dist in zip(latitudes, longitudes, distances):
        if lat is None or lon is None or dist is None or (lat == 0 and lon == 0):
            continue
        if next_at is None or dist >= next_at:
            points.append((float(lat), float(lon)))
            next_at = dist + _SAMPLE_STEP_M
    return points


def _share_near(points: list[tuple[float, float]], others: list[tuple[float, float]]) -> float:
    if not points or not others:
        return 0.0
    grid: dict[tuple[int, int], list[tuple[float, float]]] = {}
    for lat, lon in others:
        grid.setdefault((int(lat // _CELL_DEG), int(lon // _CELL_DEG)), []).append((lat, lon))
    near = 0
    for lat, lon in points:
        cell_lat, cell_lon = int(lat // _CELL_DEG), int(lon // _CELL_DEG)
        scale = math.cos(math.radians(lat))
        found = False
        for d_lat in (-1, 0, 1):
            for d_lon in (-1, 0, 1):
                for o_lat, o_lon in grid.get((cell_lat + d_lat, cell_lon + d_lon), ()):
                    dy = (o_lat - lat) * 111_320.0
                    dx = (o_lon - lon) * 111_320.0 * scale
                    if dx * dx + dy * dy <= OVERLAP_TOLERANCE_M ** 2:
                        found = True
                        break
                if found:
                    break
            if found:
                break
        near += found
    return near / len(points)


def track_overlap(a: tuple[list, list, list], b: tuple[list, list, list]) -> float:
    """Part commune des deux traces (0 à 1) : chaque trace doit passer près de l'autre."""

    return samples_overlap(_samples(*a), _samples(*b))


def sample_track(latitudes, longitudes, distances) -> list[tuple[float, float]]:
    """Trace réduite à un point tous les 100 m, comme pour `track_overlap`."""

    return _samples(latitudes, longitudes, distances)


def samples_overlap(points_a: list[tuple[float, float]], points_b: list[tuple[float, float]]) -> float:
    """`track_overlap` sur des traces déjà réduites par `sample_track`."""

    return min(_share_near(points_a, points_b), _share_near(points_b, points_a))
