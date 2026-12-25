"""Repères estimés pour un premier réglage, quand l'athlète ne les connaît pas.

Règles pures, sans IA. Ce sont des points de départ affichés comme « estimés » :
l'athlète les valide dans le parcours « Premier réglage », la montre et les tests
de terrain les remplacent ensuite (suggestions de seuil et de VMA).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from opencoach.physiology.threshold_suggestion import _ZONE_UPPER_RATIOS

# Durée à laquelle on tient sa VMA (min) et perte par doublement de durée :
# 5 km en 20 min ≈ 93 % de la VMA, 10 km ≈ 89 %, semi ≈ 84 %, marathon ≈ 80 %.
_VMA_DURATION_MIN = 6.0
_VMA_LOSS_PER_LOG = 0.06
_SV2_SHARE_OF_MAX = 0.90
_SV2_SHARE_OF_RESERVE = 0.85


@dataclass(frozen=True, slots=True)
class HeartEstimate:
    max_heart_rate: int
    max_estimated: bool
    threshold_heart_rate_2: int
    threshold_heart_rate_1: int
    zones: dict[str, int]


def max_heart_rate_from_age(age: int) -> int:
    """Tanaka (2001) : 208 − 0,7 × âge. Écart type ≈ 10 bpm : un repère, pas une mesure."""

    return round(208 - 0.7 * age)


def heart_estimate(*, age: int | None, max_heart_rate: int | None, resting_heart_rate: int | None) -> HeartEstimate | None:
    estimated = not max_heart_rate
    maximum = max_heart_rate or (max_heart_rate_from_age(age) if age and 10 <= age <= 100 else None)
    if not maximum or not 120 <= maximum <= 230:
        return None
    if resting_heart_rate and 30 <= resting_heart_rate < maximum - 40:
        sv2 = round(resting_heart_rate + _SV2_SHARE_OF_RESERVE * (maximum - resting_heart_rate))
    else:
        sv2 = round(_SV2_SHARE_OF_MAX * maximum)
    zones = {f"z{index}": round(sv2 * ratio) for index, ratio in enumerate(_ZONE_UPPER_RATIOS, start=1)}
    zones["z5"] = maximum
    return HeartEstimate(
        max_heart_rate=maximum,
        max_estimated=estimated,
        threshold_heart_rate_2=sv2,
        # Même règle que l'estimation de SV1 du serveur : haut de la zone 2.
        threshold_heart_rate_1=zones["z2"],
        zones=zones,
    )


def vma_share(duration_minutes: float) -> float:
    """Part de la VMA tenue sur une course de cette durée."""

    if duration_minutes <= _VMA_DURATION_MIN:
        return 1.0
    return 1.0 - _VMA_LOSS_PER_LOG * math.log(duration_minutes / _VMA_DURATION_MIN)


def vma_from_race(distance_km: float, duration_seconds: float) -> float | None:
    """VMA (km/h, au dixième) déduite d'une course sur route à plat, à fond."""

    if not 1 <= distance_km <= 50 or duration_seconds <= 0:
        return None
    minutes = duration_seconds / 60
    speed = distance_km / (minutes / 60)
    if not 5 <= speed <= 26:
        return None
    vma = speed / vma_share(minutes)
    return round(vma, 1) if 8 <= vma <= 26 else None
