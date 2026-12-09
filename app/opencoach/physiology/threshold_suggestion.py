"""Proposition de seuil lactique et de zones à partir des mesures montre.

COROS enregistre avec chaque activité le seuil lactique (LTHR) estimé par
la montre. Quand le profil ne le reprend pas, OpenCoach propose de
l'utiliser comme seuil 2 et de recaler les zones (modèle de Friel pour
la course à pied). L'athlète valide : rien n'est modifié automatiquement.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass


# Bornes hautes des zones en fraction du seuil lactique (Friel, course).
_ZONE_UPPER_RATIOS = (0.84, 0.89, 0.94, 0.99)
_MINIMUM_ACTIVITIES = 5
_MINIMUM_DIFFERENCE_BPM = 3


@dataclass(frozen=True, slots=True)
class ThresholdSuggestion:
    lactate_threshold_bpm: int
    activity_count: int
    current_threshold_bpm: int | None
    current_zone_max_bpm: dict[str, int]
    proposed_zone_max_bpm: dict[str, int]
    reason: str


def suggest_threshold(
    *,
    measured_thresholds: Iterable[int],
    current_threshold_bpm: int | None,
    current_zones: dict | None,
    max_heart_rate: int | None,
) -> ThresholdSuggestion | None:
    values = [int(value) for value in measured_thresholds if value]
    if len(values) < _MINIMUM_ACTIVITIES:
        return None

    # Valeur la plus fréquente : la montre la recalcule rarement.
    lthr, count = Counter(values).most_common(1)[0]
    if count < _MINIMUM_ACTIVITIES:
        return None

    current = _zone_max(current_zones)
    proposed = {
        f"z{index}": round(lthr * ratio)
        for index, ratio in enumerate(_ZONE_UPPER_RATIOS, start=1)
    }
    proposed["z5"] = max_heart_rate or current.get("z5") or lthr + 15

    threshold_differs = (
        current_threshold_bpm is None
        or abs(current_threshold_bpm - lthr) >= _MINIMUM_DIFFERENCE_BPM
    )
    # Zone 4 nettement sous celle qu'on proposerait (99 % du seuil) : la
    # comparer au seuil lui-même signalerait des zones déjà correctes.
    zone_four_below = (
        current.get("z4") is not None and current["z4"] < proposed["z4"] - 1
    )
    if not threshold_differs and not zone_four_below:
        return None

    if current_threshold_bpm is None:
        reason = (
            f"Ta montre estime ton seuil lactique à {lthr} bpm "
            f"({count} activités), mais ton profil n'a pas de seuil 2."
        )
    else:
        reason = (
            f"Ta montre estime ton seuil lactique à {lthr} bpm "
            f"({count} activités), ton profil indique "
            f"{current_threshold_bpm} bpm."
        )
    if zone_four_below:
        reason += (
            f" Ta zone 4 s'arrête à {current['z4']} bpm, sous ce seuil : "
            "les séances au seuil sont donc prescrites un peu trop bas."
        )

    return ThresholdSuggestion(
        lactate_threshold_bpm=lthr,
        activity_count=count,
        current_threshold_bpm=current_threshold_bpm,
        current_zone_max_bpm=current,
        proposed_zone_max_bpm=proposed,
        reason=reason,
    )


def _zone_max(zones: dict | None) -> dict[str, int]:
    result: dict[str, int] = {}
    if not isinstance(zones, dict):
        return result
    for name, zone in zones.items():
        if isinstance(zone, dict) and isinstance(zone.get("max_bpm"), (int, float)):
            result[name] = int(zone["max_bpm"])
    return result
