"""Fatigue qui justifie, ou non, une semaine entière de récupération.

Règle pure. Le dimanche soir, juste après la sortie longue, la forme
(CTL − ATL) est souvent très négative : c'est voulu en bloc de travail. Tant
que la nuit (VFC, FC de repos, sommeil) et la récupération de la montre vont
bien, le corps encaisse la charge : la semaine de charge est gardée. Le cycle
prévoit déjà une semaine allégée toutes les trois à quatre semaines.
"""

from __future__ import annotations

ALERT_LEVELS = frozenset({"warning", "critical"})
# Récupération COROS minimale pour dire que la charge est encaissée.
COROS_RECOVERY_MINIMUM = 70.0
# Au-delà de deux fois le seuil critique, la charge reste une alerte.
DEEP_FORM_FACTOR = 2.0
_BODY_MARKERS = frozenset({"hrv", "resting_hr"})


def load_absorbed(readiness, *, critical_balance: float) -> bool:
    """Seule la charge est en alerte, et les mesures du corps sont bonnes."""

    signals = tuple(getattr(readiness, "signals", ()) or ())
    alerts = {signal.metric for signal in signals if signal.level in ALERT_LEVELS}
    if alerts != {"training_load"}:
        return False
    load = next(signal for signal in signals if signal.metric == "training_load")
    if (
        load.current_value is not None
        and load.current_value <= critical_balance * DEEP_FORM_FACTOR
    ):
        return False
    coros = next((s for s in signals if s.metric == "coros_recovery"), None)
    if (
        coros is not None
        and coros.current_value is not None
        and coros.current_value < COROS_RECOVERY_MINIMUM
    ):
        return False
    return any(
        signal.metric in _BODY_MARKERS and signal.level == "normal"
        for signal in signals
    )
