"""Ta montée : vitesse ascensionnelle prévue selon la pente et le cœur, et son évolution (règles pures, sans IA).

Chaque sortie à pied est découpée en tronçons d'environ 3 minutes ; ceux qui montent d'au moins 4 % (après les
10 premières minutes, cœur pris une minute après le début du tronçon pour laisser le temps à la FC de monter)
nourrissent un modèle personnel : VAM = a + b × pente + c × FC, ajusté sur les 12 derniers mois.

- Prévision : la VAM du modèle sur 5, 8 et 12 % au haut des zones 2, 3 et 4.
- Évolution : chaque tronçon reçoit un indice = VAM réelle / VAM attendue ; la médiane des sorties des 6 dernières
  semaines est comparée à celle des sorties d'avant. Une sortie varie d'environ 5 % d'une fois à l'autre (essai
  du 2026-12-29 sur deux ans de sorties) : rien n'est dit sous 3 sorties récentes, et un écart de moins de 5 %
  est « stable ».
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from statistics import median

MIN_GRADE = 0.04
WINDOW_SECONDS = 180
MIN_WINDOW_SECONDS = 150
SKIP_START_SECONDS = 600
HEART_LAG_SECONDS = 60
SMOOTH_HALF_SAMPLES = 15

MODEL_DAYS = 365
RECENT_DAYS = 42
MIN_SEGMENTS = 40
MIN_OUTINGS = 8
MIN_RECENT_OUTINGS = 3
MIN_BEFORE_OUTINGS = 5
NOTEWORTHY = 0.05
FORECAST_GRADES = (5, 8, 12)


@dataclass(frozen=True, slots=True)
class Trace:
    day: date
    time_s: list
    distance_m: list
    altitude_m: list
    heart_rate: list


@dataclass(frozen=True, slots=True)
class ClimbSegment:
    day: date
    grade_percent: float
    vertical_m_per_hour: float
    heart_rate: float


@dataclass(frozen=True, slots=True)
class Forecast:
    grade_percent: int
    zone: str
    heart_rate: int
    vertical_m_per_hour: int


@dataclass(frozen=True, slots=True)
class ClimbEfficiency:
    outings: int
    segments: int
    forecasts: tuple[Forecast, ...]
    trend: str | None  # better | stable | worse, None sans assez de sorties récentes
    change_percent: float | None
    recent_outings: int
    message: str


def _smooth(values: list, half: int = SMOOTH_HALF_SAMPLES) -> list[float | None]:
    """Moyenne glissante centrée (traces de quelques milliers de points)."""

    n = len(values)
    result: list[float | None] = []
    for index in range(n):
        window = [value for value in values[max(0, index - half):min(n, index + half + 1)] if value is not None]
        result.append(sum(window) / len(window) if window else None)
    return result


def climb_segments(trace: Trace) -> list[ClimbSegment]:
    """Tronçons de ~3 min qui montent d'au moins 4 %, avec leur VAM et leur FC."""

    n = min(len(trace.time_s), len(trace.distance_m), len(trace.altitude_m), len(trace.heart_rate))
    if n < 300:
        return []
    times, distances, hearts = trace.time_s, trace.distance_m, trace.heart_rate
    altitudes = _smooth(trace.altitude_m[:n])
    segments: list[ClimbSegment] = []
    start = 0
    while start < n - 1:
        end = start
        while end < n - 1 and (times[end] or 0) - (times[start] or 0) < WINDOW_SECONDS:
            end += 1
        if end == start:
            start += 1
            continue
        values = (times[start], times[end], distances[start], distances[end], altitudes[start], altitudes[end])
        if None in values or times[end] - times[start] < MIN_WINDOW_SECONDS or times[start] < SKIP_START_SECONDS:
            start = end
            continue
        distance = distances[end] - distances[start]
        gain = altitudes[end] - altitudes[start]
        duration = times[end] - times[start]
        if distance > 100 and gain / distance >= MIN_GRADE:
            lagged = [
                heart for index, heart in enumerate(hearts[start:end], start=start)
                if heart and times[index] is not None and times[index] - times[start] >= HEART_LAG_SECONDS
            ]
            if len(lagged) >= 20:
                segments.append(ClimbSegment(
                    day=trace.day,
                    grade_percent=gain / distance * 100,
                    vertical_m_per_hour=gain / duration * 3600,
                    heart_rate=sum(lagged) / len(lagged),
                ))
        start = end
    return segments


def _least_squares(rows: list[tuple[float, float, float]], targets: list[float]) -> tuple[float, float, float] | None:
    size = 3
    matrix = [[sum(row[i] * row[j] for row in rows) for j in range(size)] for i in range(size)]
    vector = [sum(row[i] * target for row, target in zip(rows, targets)) for i in range(size)]
    for i in range(size):
        pivot = max(range(i, size), key=lambda r: abs(matrix[r][i]))
        if abs(matrix[pivot][i]) < 1e-9:
            return None
        matrix[i], matrix[pivot] = matrix[pivot], matrix[i]
        vector[i], vector[pivot] = vector[pivot], vector[i]
        for r in range(size):
            if r != i:
                factor = matrix[r][i] / matrix[i][i]
                for j in range(i, size):
                    matrix[r][j] -= factor * matrix[i][j]
                vector[r] -= factor * vector[i]
    return tuple(vector[i] / matrix[i][i] for i in range(size))  # type: ignore[return-value]


def _expected(model: tuple[float, float, float], grade: float, heart_rate: float) -> float:
    return model[0] + model[1] * grade + model[2] * heart_rate


def climb_efficiency(
    segments: list[ClimbSegment],
    *,
    today: date,
    zone_tops: dict[str, int],
    recent_days: int = RECENT_DAYS,
) -> ClimbEfficiency | None:
    """Prévision et évolution, ou None sans assez de montées sur les 12 derniers mois.

    ``recent_days`` : période comparée à tout ce qui précède (6 semaines par défaut).
    """

    recent = [segment for segment in segments if today - timedelta(days=MODEL_DAYS) <= segment.day <= today]
    outings = {segment.day for segment in recent}
    if len(recent) < MIN_SEGMENTS or len(outings) < MIN_OUTINGS:
        return None
    model = _least_squares(
        [(1.0, segment.grade_percent, segment.heart_rate) for segment in recent],
        [segment.vertical_m_per_hour for segment in recent],
    )
    # Un modèle où monter plus raide ou le cœur plus haut ne fait pas monter plus vite n'a pas de sens : on se tait.
    if model is None or model[1] <= 0 or model[2] <= 0:
        return None

    forecasts = tuple(
        Forecast(grade, zone, top, round(_expected(model, grade, top) / 10) * 10)
        for grade in FORECAST_GRADES
        for zone, top in zone_tops.items()
        if _expected(model, grade, top) > 0
    )

    indices: dict[date, list[float]] = {}
    for segment in recent:
        expected = _expected(model, segment.grade_percent, segment.heart_rate)
        if expected > 50:
            indices.setdefault(segment.day, []).append(segment.vertical_m_per_hour / expected)
    by_outing = {day: median(values) for day, values in indices.items()}
    cut = today - timedelta(days=recent_days)
    latest = [value for day, value in by_outing.items() if day > cut]
    before = [value for day, value in by_outing.items() if day <= cut]

    trend, change = None, None
    if len(latest) >= MIN_RECENT_OUTINGS and len(before) >= MIN_BEFORE_OUTINGS:
        change = median(latest) / median(before) - 1
        trend = "better" if change >= NOTEWORTHY else "worse" if change <= -NOTEWORTHY else "stable"

    middle = next((item for item in forecasts if item.grade_percent == 8 and item.zone == "z3"), None)
    head = (
        f"Sur 8 %, cœur en zone 3, tu montes à environ {middle.vertical_m_per_hour} m/h."
        if middle else "Ta vitesse de montée selon la pente et le cœur."
    )
    if trend == "better":
        tail = (
            f" Sur tes dernières montées, tu montes {round(change * 100)} % plus vite à cœur égal qu'avant"
            " (le frais y aide : à effort égal, le cœur monte moins qu'au chaud)."
        )
    elif trend == "worse":
        tail = (
            f" Sur tes dernières montées, tu montes {round(-change * 100)} % moins vite à cœur égal qu'avant : "
            "fatigue, chaleur ou manque de côtes ces dernières semaines ?"
        )
    elif trend == "stable":
        tail = " Tes dernières montées sont au même niveau qu'avant."
    else:
        tail = f" Pour suivre ton évolution, il faut au moins {MIN_RECENT_OUTINGS} sorties vallonnées en 6 semaines."
    return ClimbEfficiency(
        outings=len(outings),
        segments=len(recent),
        forecasts=forecasts,
        trend=trend,
        change_percent=round(change * 100, 1) if change is not None else None,
        recent_outings=len(latest),
        message=head + tail,
    )
