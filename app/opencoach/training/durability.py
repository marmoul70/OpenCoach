"""Endurance sur la durée : la FC monte-t-elle à effort égal ?

La sortie est découpée en tronçons ; la vitesse de chacun est ramenée à
une vitesse équivalente à plat, puis on compare le rapport FC / vitesse
de la deuxième moitié à celui de la première, échauffement exclu.
+5 % = il faut 5 % de battements en plus pour avancer pareil.

Le résultat n'est rendu que s'il est fiable : effort régulier, relief
modéré ou corrigé, et valeur stable quand on change de découpage.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Sequence

# À augmenter si le calcul change : les mesures enregistrées sont refaites.
METHOD_VERSION = 1

MIN_SECONDS = 40 * 60
_WARMUP_SECONDS = 10 * 60
# Le calcul principal, et les deux découpages qui doivent le confirmer.
_CHUNK_M = 200.0
_CHECK_CHUNKS_M = (100.0, 400.0)
_MAX_DISAGREEMENT = 5.0
_MAX_GAP_SECONDS = 30
_MIN_SPEED_MPS = 0.5
_MIN_HEART_RATE = 60.0
# Moyenne plus basse en courant : capteur défaillant.
_MIN_MEAN_HEART_RATE = 90.0
# Lissage de l'altitude, de part et d'autre du point.
_SMOOTH_M = 50.0
# Au-delà, on marche : la correction de pente ne vaut plus.
_MAX_GRADE = 0.10
_MIN_KEPT_SHARE = 0.85
_MAX_SPEED_VARIATION = 0.20
_MAX_CLIMB_PER_KM = 35.0
_MAX_CLIMB_PER_KM_UNCORRECTED = 12.0
_MAX_PLAUSIBLE_PERCENT = 25.0

Values = Sequence[float | None]
_Point = tuple[float, float, float, float]
_Chunk = tuple[float, float, float]


def flat_equivalent(grade: float) -> float:
    """Coût énergétique de la pente par rapport au plat (Minetti, 2002)."""

    return (
        155.4 * grade**5 - 30.4 * grade**4 - 43.3 * grade**3
        + 46.3 * grade**2 + 19.5 * grade + 3.6
    ) / 3.6


def measure_drift(
    *,
    time_s: Values,
    heart_rate: Values,
    distance_m: Values = (),
    speed_mps: Values = (),
    altitude_m: Values = (),
    adjusted_speed_mps: Values = (),
    climb_per_km: float | None = None,
) -> float | None:
    """Hausse du rapport FC / vitesse en deuxième moitié (en %), ou None."""

    if len(time_s) < 2 or len(heart_rate) != len(time_s):
        return None
    # Altitude d'abord : même méthode pour toutes les sorties. À défaut,
    # l'allure ajustée du fournisseur, déjà ramenée au plat.
    altitude = altitude_m if len(altitude_m) == len(time_s) else ()
    adjusted = () if altitude else adjusted_speed_mps
    corrected = bool(altitude) or len(adjusted) == len(time_s)
    limit = _MAX_CLIMB_PER_KM if corrected else _MAX_CLIMB_PER_KM_UNCORRECTED
    if climb_per_km is not None and climb_per_km > limit:
        return None

    distance = (
        _integrate(time_s, adjusted)
        if len(adjusted) == len(time_s)
        else distance_m
        if len(distance_m) == len(time_s)
        else _integrate(time_s, speed_mps)
        if len(speed_mps) == len(time_s)
        else ()
    )
    points = _points(time_s, distance, heart_rate, altitude)
    if not points:
        return None

    main = _drift(_kept_chunks(points, _CHUNK_M))
    if main is None or abs(main) > _MAX_PLAUSIBLE_PERCENT:
        return None
    checks = [_drift(_kept_chunks(points, size), check=False) for size in _CHECK_CHUNKS_M]
    if any(value is None or abs(value - main) > _MAX_DISAGREEMENT for value in checks):
        return None
    return round(main, 1)


def _integrate(time_s: Values, speed_mps: Values) -> list[float | None]:
    """Distance cumulée quand le flux manque ; les pauses ne comptent pas."""

    total = 0.0
    result: list[float | None] = [0.0]
    for index in range(1, len(time_s)):
        start, end, speed = time_s[index - 1], time_s[index], speed_mps[index - 1]
        if start is not None and end is not None and speed is not None and 0 < end - start <= _MAX_GAP_SECONDS:
            total += (end - start) * speed
        result.append(total)
    return result


def _points(time_s: Values, distance: Values, heart_rate: Values, altitude: Values) -> list[_Point]:
    """Points complets, altitude lissée sur la distance."""

    raw: list[_Point] = []
    for index, (time, meters, bpm) in enumerate(zip(time_s, distance, heart_rate)):
        height = altitude[index] if altitude else 0.0
        if time is None or meters is None or height is None or bpm is None or bpm < _MIN_HEART_RATE:
            continue
        if raw and (meters <= raw[-1][1] or time <= raw[-1][0]):
            continue
        raw.append((time, meters, bpm, height))
    if not altitude:
        return raw

    points: list[_Point] = []
    low = high = 0
    total = 0.0
    for time, meters, bpm, _ in raw:
        while high < len(raw) and raw[high][1] <= meters + _SMOOTH_M:
            total += raw[high][3]
            high += 1
        while raw[low][1] < meters - _SMOOTH_M:
            total -= raw[low][3]
            low += 1
        points.append((time, meters, bpm, total / (high - low)))
    return points


def _kept_chunks(points: list[_Point], size: float) -> tuple[list[_Chunk], float]:
    """Tronçons (durée, vitesse à plat, FC) hors échauffement et fortes
    pentes, avec la part du temps gardée."""

    kept: list[_Chunk] = []
    elapsed = total = 0.0
    start = 0
    beats = moving = covered = 0.0
    for index in range(1, len(points)):
        gap = points[index][0] - points[index - 1][0]
        meters = points[index][1] - points[index - 1][1]
        if gap > _MAX_GAP_SECONDS:
            start, beats, moving, covered = index, 0.0, 0.0, 0.0
            continue
        if meters / gap >= _MIN_SPEED_MPS:
            beats += points[index][2] * gap
            moving += gap
            covered += meters
        if covered < size:
            continue
        elapsed += moving
        if elapsed > _WARMUP_SECONDS:
            total += moving
            grade = (points[index][3] - points[start][3]) / (points[index][1] - points[start][1])
            if abs(grade) <= _MAX_GRADE:
                kept.append((moving, covered / moving * flat_equivalent(grade), beats / moving))
        start, beats, moving, covered = index, 0.0, 0.0, 0.0
    share = sum(chunk[0] for chunk in kept) / total if total else 0.0
    return kept, share


def _mean(chunks: list[_Chunk], column: int) -> float:
    return sum(chunk[0] * chunk[column] for chunk in chunks) / sum(chunk[0] for chunk in chunks)


def _drift(measured: tuple[list[_Chunk], float], *, check: bool = True) -> float | None:
    chunks, share = measured
    duration = sum(chunk[0] for chunk in chunks)
    if check:
        if share < _MIN_KEPT_SHARE or duration + _WARMUP_SECONDS < MIN_SECONDS * 0.95:
            return None
        speed = _mean(chunks, 1)
        variance = sum(chunk[0] * (chunk[1] - speed) ** 2 for chunk in chunks) / duration
        if variance**0.5 / speed > _MAX_SPEED_VARIATION or _mean(chunks, 2) < _MIN_MEAN_HEART_RATE:
            return None

    first: list[_Chunk] = []
    second: list[_Chunk] = []
    elapsed = 0.0
    for chunk in chunks:
        (first if elapsed < duration / 2 else second).append(chunk)
        elapsed += chunk[0]
    if not first or not second:
        return None
    before = _mean(first, 2) / _mean(first, 1)
    after = _mean(second, 2) / _mean(second, 1)
    return (after / before - 1) * 100
