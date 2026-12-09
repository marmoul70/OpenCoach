"""Seuil 1 (seuil aérobie, SV1) estimé quand aucune mesure ne le donne.

Aucune source connectée ne fournit le seuil aérobie : COROS et
Intervals.icu ne donnent que le seuil lactique. Selon le modèle de Friel
(celui des zones d'OpenCoach), le seuil aérobie se situe au haut de la
zone 2, soit environ 89 % du seuil lactique.
"""

from __future__ import annotations

AEROBIC_RATIO = 0.89


def estimate_aerobic_threshold(
    lactate_threshold_bpm: int | None,
    zones: dict | None,
    resting_heart_rate: int | None = None,
) -> tuple[int, str] | None:
    """(valeur, explication) ; haut de la zone 2 du profil s'il est cohérent, sinon 89 % du seuil."""

    if not lactate_threshold_bpm:
        return None
    z2 = None
    if isinstance(zones, dict) and isinstance(zones.get("z2"), dict):
        value = zones["z2"].get("max_bpm")
        z2 = int(value) if isinstance(value, (int, float)) else None
    floor = (resting_heart_rate or 40) + 20
    if z2 is not None and floor < z2 < lactate_threshold_bpm - 5:
        return z2, f"haut de ta zone 2 ({z2} bpm), seuil lactique {lactate_threshold_bpm} bpm"
    estimate = round(lactate_threshold_bpm * AEROBIC_RATIO)
    if estimate <= floor:
        return None
    return estimate, f"89 % du seuil lactique ({lactate_threshold_bpm} bpm)"
