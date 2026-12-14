"""Coût personnel des montées et des descentes, lu dans les sorties.

Pour chaque sortie détaillée (flux temps, distance, altitude), la trace
est découpée en tronçons de 100 m. L'allure de chaque tronçon est
rapportée à l'allure sur le plat de la même sortie : on compare l'athlète
à lui-même dans la même séance, ce qui neutralise l'intensité du jour
(une sortie facile en montagne ne fait pas passer les montées pour plus
coûteuses qu'elles ne le sont).

Les rapports sont regroupés par tranche de pente (médiane sur toutes les
sorties). Une tranche sans assez de mesures garde le modèle général :
1 km à plat = 1, 100 m de D+ = 1 km, 400 m de D- = 1 km.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from statistics import median

from opencoach.training.pace_fade import PaceFade, build_pace_fade, outing_fade_rate

# Longueur des tronçons de mesure.
_CHUNK_M = 100.0
# Lissage de l'altitude (points de part et d'autre), contre le bruit.
_SMOOTH_RADIUS = 5
# Arrêts (ravitaillement, photo) : un tronçon plus lent est ignoré.
_MAX_CHUNK_PACE_MIN_KM = 30.0
# Plat de référence d'une sortie : pente absolue sous 3 %.
_FLAT_LIMIT = 0.03
# Distance à plat minimale pour établir l'allure de référence.
_MIN_FLAT_CHUNKS = 10
# Mesures minimales (tronçons de 100 m) pour retenir une tranche.
_MIN_BUCKET_CHUNKS = 15
# Sorties nécessaires pour annoncer un profil personnel.
MIN_ACTIVITIES = 3

# Tranches de pente (bornes en fraction, croissantes) et pente type
# utilisée pour le modèle général.
GRADE_BUCKETS: tuple[tuple[float, float, float], ...] = (
    (-1.0, -0.20, -0.25),
    (-0.20, -0.12, -0.15),
    (-0.12, -0.06, -0.09),
    (-0.06, -0.03, -0.045),
    (-0.03, 0.03, 0.0),
    (0.03, 0.06, 0.045),
    (0.06, 0.12, 0.09),
    (0.12, 0.20, 0.15),
    (0.20, 1.0, 0.25),
)


@dataclass(frozen=True, slots=True)
class ActivityTrace:
    """Flux d'une sortie, alignés (une valeur par échantillon)."""

    time_s: list[float | None]
    distance_m: list[float | None]
    altitude_m: list[float | None]


@dataclass(frozen=True, slots=True)
class ClimbProfile:
    """Facteurs d'allure personnels par tranche de pente (1 = plat)."""

    factors: dict[int, float]
    activity_count: int
    # Ralentissement mesuré sur les sorties d'au moins 2 h 30.
    fade: PaceFade | None = None

    def factor(self, grade: float) -> float:
        """Coût d'un kilomètre à cette pente, en kilomètres à plat."""

        index = bucket_index(grade)
        personal = self.factors.get(index)
        return personal if personal is not None else generic_factor(grade)


def generic_factor(grade: float) -> float:
    """Modèle général : 100 m de D+ = 1 km, 400 m de D- = 1 km."""

    if grade >= 0:
        return 1 + grade * 10
    return 1 + abs(grade) * 2.5


def bucket_index(grade: float) -> int:
    for index, (low, high, _typical) in enumerate(GRADE_BUCKETS):
        if low <= grade < high:
            return index
    return 0 if grade < 0 else len(GRADE_BUCKETS) - 1


def _smooth(values: list[float]) -> list[float]:
    smoothed = []
    for index in range(len(values)):
        window = values[max(0, index - _SMOOTH_RADIUS): index + _SMOOTH_RADIUS + 1]
        smoothed.append(sum(window) / len(window))
    return smoothed


def _clean_samples(trace: ActivityTrace) -> list[tuple[float, float, float]]:
    """Échantillons complets (temps, distance, altitude), distance croissante."""

    samples = []
    last_distance = -1.0
    for time, distance, altitude in zip(trace.time_s, trace.distance_m, trace.altitude_m):
        if time is None or distance is None or altitude is None:
            continue
        if distance <= last_distance:
            continue
        samples.append((float(time), float(distance), float(altitude)))
        last_distance = distance
    return samples


def _chunks(trace: ActivityTrace) -> list[tuple[float, float, float]]:
    """Tronçons de 100 m, arrêts exclus : (pente, minutes, km)."""

    samples = _clean_samples(trace)
    if len(samples) < 2:
        return []
    altitudes = _smooth([sample[2] for sample in samples])

    chunks: list[tuple[float, float, float]] = []
    start = 0
    for index in range(1, len(samples)):
        length = samples[index][1] - samples[start][1]
        if length < _CHUNK_M:
            continue
        duration = samples[index][0] - samples[start][0]
        if duration > 0:
            minutes, kilometers = duration / 60, length / 1000
            if minutes / kilometers <= _MAX_CHUNK_PACE_MIN_KM:
                grade = (altitudes[index] - altitudes[start]) / length
                chunks.append((grade, minutes, kilometers))
        start = index
    return chunks


def activity_ratios(trace: ActivityTrace) -> dict[int, list[float]]:
    """Rapports allure / allure à plat de la sortie, par tranche de pente."""

    return _ratios(_chunks(trace))


def _ratios(measured: list[tuple[float, float, float]]) -> dict[int, list[float]]:
    chunks = [(grade, minutes / kilometers) for grade, minutes, kilometers in measured]
    flat = [pace for grade, pace in chunks if abs(grade) < _FLAT_LIMIT]
    if len(flat) < _MIN_FLAT_CHUNKS:
        return {}
    reference = median(flat)

    ratios: dict[int, list[float]] = {}
    for grade, pace in chunks:
        ratios.setdefault(bucket_index(grade), []).append(pace / reference)
    return ratios


def build_climb_profile(traces: list[ActivityTrace]) -> ClimbProfile | None:
    """Profil personnel, ou None sans assez de sorties exploitables."""

    pooled: dict[int, list[float]] = {}
    used = 0
    outings = [_chunks(trace) for trace in traces]
    for chunks in outings:
        ratios = _ratios(chunks)
        # Une sortie sans relief n'apprend rien sur les pentes.
        if not ratios or set(ratios) == {bucket_index(0.0)}:
            continue
        used += 1
        for index, values in ratios.items():
            pooled.setdefault(index, []).extend(values)
    if used < MIN_ACTIVITIES:
        return None

    flat_index = bucket_index(0.0)
    factors = {}
    for index, values in pooled.items():
        if index == flat_index or len(values) < _MIN_BUCKET_CHUNKS:
            continue
        typical = GRADE_BUCKETS[index][2]
        # Garde-fous : jamais plus rapide que le plat en montée, ni
        # plus de trois fois le modèle général.
        floor = 1.0 if typical > 0 else 0.7
        ceiling = generic_factor(typical) * 3
        factors[index] = round(min(max(median(values), floor), ceiling), 3)
    if not factors:
        return None
    profile = ClimbProfile(factors=factors, activity_count=used)
    return replace(
        profile,
        fade=build_pace_fade(
            [
                outing_fade_rate(
                    [
                        (minutes, kilometers * profile.factor(grade))
                        for grade, minutes, kilometers in chunks
                    ]
                )
                for chunks in outings
            ]
        ),
    )
