"""Tests de terrain guidés : demi-Cooper (VMA) et test de seuil 30 min.

Règles pures, déterministes. Une séance de test est une séance « en plus » de type
``physiological_test`` : échauffement, test, retour au calme, envoyée à la montre
**sans cible** (au ressenti : c'est un effort maximal ou au seuil, pas une allure imposée).

Une fois la sortie associée, ``read_result`` lit les flux de la montre :

- demi-Cooper : la plus grande distance couverte en 6 minutes ; VMA = vitesse moyenne
  (distance en mètres / 100 = km/h) ;
- seuil 30 min : les 20 dernières minutes des 30 minutes les plus rapides ; leur FC moyenne
  est la FC au seuil (SV2), leur allure l'allure au seuil.

Le résultat n'est **jamais appliqué tout seul** : l'athlète le valide.
"""

from __future__ import annotations

from dataclasses import dataclass

TEST_TYPE = "physiological_test"
HALF_COOPER = "half_cooper"
THRESHOLD_30 = "threshold_30_min"

WARMUP_MINUTES = 20
COOLDOWN_MINUTES = 10

# En dehors, c'est une erreur de mesure (GPS, sortie mal associée), pas un résultat.
VMA_RANGE_KMH = (8.0, 26.0)
THRESHOLD_HR_RANGE = (110, 210)
THRESHOLD_PACE_RANGE = (150, 600)  # secondes par km


@dataclass(frozen=True, slots=True)
class FieldTest:
    key: str
    title: str
    metric: str
    test_minutes: int
    summary: str
    warmup: tuple[str, ...]
    effort: tuple[str, ...]
    terrain: str

    @property
    def total_minutes(self) -> int:
        return WARMUP_MINUTES + self.test_minutes + COOLDOWN_MINUTES


FIELD_TESTS: tuple[FieldTest, ...] = (
    FieldTest(
        key=HALF_COOPER,
        title="Test VMA — demi-Cooper 6 min",
        metric="vma",
        test_minutes=6,
        summary="Six minutes à fond, la plus grande distance possible : elle donne ta VMA.",
        warmup=(
            "15 min de footing très facile.",
            "Quelques gammes : montées de genoux, talons-fesses, pas chassés.",
            "3 accélérations de 20 s, de plus en plus vite, 1 min de marche entre chaque.",
            "2 à 3 min de marche avant le départ.",
        ),
        effort=(
            "Pars vite mais pas en sprint : la première minute ne doit pas te mettre dans le rouge.",
            "Garde une allure la plus régulière possible ; accélère sur la dernière minute si tu peux.",
            "C'est un effort maximal : tu dois être vidé à la fin des 6 minutes.",
        ),
        terrain="Sur piste ou sur un terrain plat, sans relance ni virage serré, GPS bien capté.",
    ),
    FieldTest(
        key=THRESHOLD_30,
        title="Test de seuil — 30 min",
        metric="threshold_heart_rate_2",
        test_minutes=30,
        summary="Trente minutes au plus vite que tu peux tenir régulièrement : les 20 dernières donnent ta FC et ton allure au seuil.",
        warmup=(
            "15 min de footing facile.",
            "3 accélérations de 20 s, 1 min de récupération entre chaque.",
            "2 min de trot avant le départ.",
        ),
        effort=(
            "Cherche l'allure la plus rapide que tu peux tenir 30 minutes sans faiblir.",
            "Les 10 premières minutes servent à t'installer : ne pars pas trop vite.",
            "Respiration forte mais contrôlée, tu peux dire quelques mots, pas une phrase.",
        ),
        terrain="Sur un terrain plat ou roulant, seul (pas en groupe), par temps doux si possible.",
    ),
)


def field_test(key: str) -> FieldTest | None:
    return next((item for item in FIELD_TESTS if item.key == key), None)


def _rpe(minimum: int, maximum: int) -> dict:
    return {"targets": [{
        "reference": "rpe", "minimum": minimum, "maximum": maximum, "unit": "/10",
        "label": "Perception de l'effort", "speed_min_kmh": None, "speed_max_kmh": None,
        "pace_fastest_seconds_per_km": None, "pace_slowest_seconds_per_km": None,
    }], "guidance": []}


def _block(name: str, phase: str, minutes: int, text: str, intensity: dict) -> dict:
    return {
        "name": name, "description": text, "duration_minutes": minutes, "phase": phase,
        "target_distance_meters": None, "target_elevation_gain_meters": None,
        "target_duration_seconds": None, "intensity": intensity,
    }


def build_prescription(test: FieldTest) -> dict:
    """Prescription au format du moteur, lue par la fiche de séance et l'envoi COROS."""
    main_rpe = (9, 10) if test.key == HALF_COOPER else (7, 8)
    return {
        "version": 2,
        "field_test": test.key,
        "intensity": _rpe(*main_rpe),
        "work_structure": {
            "type": "intervals", "stimulus": "threshold" if test.key == THRESHOLD_30 else "vo2max",
            "available_minutes": test.test_minutes, "continuous_minutes": None,
            "description": f"{test.title} : 1 × {test.test_minutes} min.", "circuit": None,
            "intervals": [{
                "repetitions": 1, "work_duration": test.test_minutes, "work_unit": "minutes",
                "work_distance_meters": None, "work_elevation_gain_meters": None, "repetition_target": None,
                "recovery_duration": None, "recovery_unit": None, "recovery_distance_meters": None,
                "recovery_elevation_gain_meters": None,
            }],
        },
        "blocks": [
            _block("Échauffement", "warmup", WARMUP_MINUTES, " ".join(test.warmup), _rpe(2, 4)),
            _block("Test", "main", test.test_minutes, " ".join(test.effort), _rpe(*main_rpe)),
            _block("Retour au calme", "cooldown", COOLDOWN_MINUTES, "10 min de footing très lent, puis marche.", _rpe(2, 3)),
        ],
    }


def build_description(test: FieldTest) -> str:
    lines = [test.summary, "", f"Échauffement — {WARMUP_MINUTES} min :"]
    lines += [f"- {line}" for line in test.warmup]
    lines += ["", f"Test — {test.test_minutes} min :"]
    lines += [f"- {line}" for line in test.effort]
    lines += ["", f"Retour au calme — {COOLDOWN_MINUTES} min : footing très lent, puis marche.", "", f"Terrain : {test.terrain}"]
    return "\n".join(lines)


@dataclass(frozen=True, slots=True)
class FieldTestResult:
    test: str
    vma_kmh: float | None = None
    threshold_heart_rate: int | None = None
    threshold_pace_seconds_per_km: int | None = None
    distance_m: float | None = None


def _farthest(times: list[float], distances: list[float], window: float) -> tuple[int, int] | None:
    """Indices (début, fin) de la plus grande distance couverte en ``window`` secondes."""
    best: tuple[float, int, int] | None = None
    start = 0
    for end in range(len(times)):
        while times[end] - times[start] > window:
            start += 1
        if times[end] - times[start] < window * 0.97:
            continue
        covered = distances[end] - distances[start]
        if best is None or covered > best[0]:
            best = (covered, start, end)
    return (best[1], best[2]) if best else None


def read_result(
    test_key: str, *, times: list[float], distances: list[float], heart_rates: list[float] | None,
) -> FieldTestResult | None:
    test = field_test(test_key)
    if test is None or len(times) < 2 or len(times) != len(distances):
        return None
    span = _farthest(times, distances, test.test_minutes * 60)
    if span is None:
        return None
    start, end = span
    if test.key == HALF_COOPER:
        distance = distances[end] - distances[start]
        vma = round(distance / (times[end] - times[start]) * 3.6, 1)
        if not VMA_RANGE_KMH[0] <= vma <= VMA_RANGE_KMH[1]:
            return None
        return FieldTestResult(test=test.key, vma_kmh=vma, distance_m=round(distance))
    # Seuil : les 20 dernières minutes des 30.
    cut = next(index for index in range(start, end + 1) if times[index] >= times[end] - 20 * 60)
    seconds = times[end] - times[cut]
    distance = distances[end] - distances[cut]
    if distance <= 0:
        return None
    pace = round(seconds / distance * 1000)
    heart = None
    if heart_rates and len(heart_rates) == len(times):
        values = [value for value in heart_rates[cut:end + 1] if value and value > 0]
        if len(values) >= (end - cut + 1) * 0.8:
            heart = round(sum(values) / len(values))
    if not THRESHOLD_PACE_RANGE[0] <= pace <= THRESHOLD_PACE_RANGE[1]:
        return None
    if heart is not None and not THRESHOLD_HR_RANGE[0] <= heart <= THRESHOLD_HR_RANGE[1]:
        heart = None
    return FieldTestResult(
        test=test.key, threshold_heart_rate=heart, threshold_pace_seconds_per_km=pace,
        distance_m=round(distances[end] - distances[start]),
    )
