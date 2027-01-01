"""Le point faible de l'athlète face à sa prochaine course.

Quatre mesures absolues, jamais une impression : le coût des montées et des
descentes face à la théorie, la tenue en fin de sortie longue, et la place du
seuil par rapport à la VMA. Chacune devient une note où 1 = « ça te coûte
vraiment du temps ». La plus forte est le point faible ; sous 1, rien ne
ressort et le plan reste équilibré. Sans mesure fiable, le coach se tait.

Le point faible ne change que la **nature** des séances, jamais leur nombre ni
la charge (``planning/weekly/training_focus.py``).

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date

from opencoach.planning.weekly.trail_rotation import is_trail_race
from opencoach.planning.weekly.training_focus import (
    BALANCED,
    CLIMB,
    DESCENT,
    ENDURANCE,
    THRESHOLD,
    UNKNOWN,
    VMA,
)
from opencoach.training.climb_profile import GRADE_BUCKETS
from opencoach.training.pace_fade import second_half_slowdown

# Course trop proche : c'est l'affûtage, plus le moment de corriger.
MIN_DAYS_TO_RACE = 21
MAX_DAYS_TO_RACE = 200

# Montées : coût mesuré / coût théorique (Minetti 2002) ; 5 % de trop = 1.
_CLIMB_MARGIN = 0.05
# Descentes douces à moyennes : aussi lent qu'à plat (1,00) = 1.
_DESCENT_GOOD = 0.95
_DESCENT_MARGIN = 0.05
# Fin de sortie longue : dérive du cœur, ou 2e moitié plus lente (10 % = 1).
_DRIFT_WEAK_PERCENT = 8.0
_SLOWDOWN_WEAK = 0.10
_ENDURANCE_RACE_MINUTES = 120.0
# Seuil d'un coureur entraîné : autour de 84 à 86 % de la VMA.
_THRESHOLD_LOW = 0.84
_THRESHOLD_HIGH = 0.86
_THRESHOLD_MARGIN = 0.04
# La VMA ne limite vraiment que jusqu'au semi.
_VMA_RACE_MAX_KM = 21.5


@dataclass(frozen=True, slots=True)
class TargetRace:
    name: str
    day: date
    distance_km: float
    elevation_gain_m: float
    expected_minutes: float


@dataclass(frozen=True, slots=True)
class Measures:
    # Facteurs d'allure personnels par tranche de pente (``climb_profile``).
    grade_factors: Mapping[int, float] | None = None
    # Dérive habituelle du cœur en sortie longue (%).
    drift_percent: float | None = None
    # Ralentissement du départ à l'arrivée attendu sur la course (0,2 = 20 %).
    race_fade: float | None = None
    # Vitesse au seuil / VMA, seulement avec une VMA testée récemment.
    threshold_share: float | None = None


@dataclass(frozen=True, slots=True)
class Finding:
    key: str
    # 1 = coûte vraiment du temps le jour de la course.
    severity: float
    reason: str


@dataclass(frozen=True, slots=True)
class WeakPoint:
    # Une clé de ``training_focus``, « balanced » ou « unknown ».
    key: str
    findings: tuple[Finding, ...]

    def finding(self, key: str) -> Finding | None:
        return next((item for item in self.findings if item.key == key), None)


def minetti_cost(grade: float) -> float:
    """Coût d'un mètre couru à cette pente, 1 = à plat (Minetti 2002)."""

    i = grade
    return (155.4 * i**5 - 30.4 * i**4 - 43.3 * i**3 + 46.3 * i**2 + 19.5 * i + 3.6) / 3.6


def find_weak_point(race: TargetRace, measures: Measures) -> WeakPoint:
    """Ce qui limite le plus l'athlète pour cette course."""

    findings = []
    if is_trail_race(distance_km=race.distance_km, elevation_gain_m=race.elevation_gain_m):
        findings += [_climb(measures), _descent(measures)]
    if race.expected_minutes >= _ENDURANCE_RACE_MINUTES:
        findings.append(_endurance(measures))
    findings += _speed(measures, race)
    known = tuple(sorted((item for item in findings if item is not None), key=lambda item: -item.severity))
    if not known:
        return WeakPoint(UNKNOWN, ())
    return WeakPoint(known[0].key if known[0].severity >= 1 else BALANCED, known)


def _factors(measures: Measures, low: float, high: float) -> list[tuple[float, float]]:
    """(pente type, facteur) des tranches comprises dans la fourchette."""

    factors = measures.grade_factors or {}
    return [
        (GRADE_BUCKETS[index][2], factor)
        for index, factor in factors.items()
        if low <= GRADE_BUCKETS[index][2] <= high
    ]


def _climb(measures: Measures) -> Finding | None:
    steps = _factors(measures, 0.03, 0.20)
    if not steps:
        return None
    ratio = sum(factor / minetti_cost(grade) for grade, factor in steps) / len(steps)
    excess = round((ratio - 1) * 100)
    return Finding(
        CLIMB,
        (ratio - 1) / _CLIMB_MARGIN,
        (
            f"En montée, tu ralentis d'environ {excess} % de plus que ce que la pente demande."
            if excess > 0
            else "Tu montes bien : tu ne ralentis pas plus que ce que la pente demande."
        ),
    )


def _descent(measures: Measures) -> Finding | None:
    steps = _factors(measures, -0.12, -0.03)
    if not steps:
        return None
    factor = sum(value for _, value in steps) / len(steps)
    gain = round((1 - factor) * 100)
    return Finding(
        DESCENT,
        (factor - _DESCENT_GOOD) / _DESCENT_MARGIN,
        (
            f"En descente douce, tu cours environ {gain} % plus vite qu'à plat."
            if gain > 0
            else "En descente douce, tu ne vas pas plus vite qu'à plat : tu y laisses du temps facile."
        ),
    )


def _endurance(measures: Measures) -> Finding | None:
    options: list[tuple[float, str]] = []
    if measures.race_fade is not None:
        slowdown = second_half_slowdown(measures.race_fade)
        options.append((
            slowdown / _SLOWDOWN_WEAK,
            f"Sur une course aussi longue, d'après tes sorties de plus de 2 h 30, ta seconde moitié "
            f"serait environ {round(slowdown * 100)} % plus lente que la première, à terrain égal.",
        ))
    if measures.drift_percent is not None:
        drift = round(measures.drift_percent)
        options.append((
            max(measures.drift_percent, 0.0) / _DRIFT_WEAK_PERCENT,
            (
                f"En sortie longue, ton cœur monte d'environ {drift} % à allure égale entre le début et la fin."
                if drift > 0
                else "En sortie longue, ton cœur reste stable jusqu'au bout."
            ),
        ))
    if not options:
        return None
    severity, reason = max(options)
    return Finding(ENDURANCE, severity, reason)


def _speed(measures: Measures, race: TargetRace) -> list[Finding | None]:
    share = measures.threshold_share
    if share is None:
        return []
    percent = round(share * 100)
    found = [
        Finding(
            THRESHOLD,
            (_THRESHOLD_LOW - share) / _THRESHOLD_MARGIN,
            f"Ton allure au seuil est à {percent} % de ta VMA ; un coureur bien entraîné tient autour de 85 %.",
        )
    ]
    if race.distance_km <= _VMA_RACE_MAX_KM:
        found.append(Finding(
            VMA,
            (share - _THRESHOLD_HIGH) / _THRESHOLD_MARGIN,
            f"Ton seuil est déjà à {percent} % de ta VMA : c'est elle qui te limite maintenant.",
        ))
    return found
