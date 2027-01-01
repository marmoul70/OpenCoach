"""Niveau et tolérance à la fatigue : ce que le coach en fait.

Le niveau donne un point de départ tant que le coach ne connaît pas encore
l'athlète (six semaines) ; ensuite les séances réellement faites décident. Seule
la limite d'un débutant (une séance dure par semaine) dure autant que son niveau.

La tolérance règle le rythme des semaines allégées et le moment où une fatigue de
charge devient une alerte. Les limites de sécurité (sortie la plus longue, charge
de la semaine) sont les mêmes pour tous.

Règles pures, sans base ni réseau.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from opencoach.planning.trajectory.load_recovery_cycle import (
    DEFAULT_RECOVERY_POLICIES,
    LoadRecoveryPolicy,
)
from opencoach.planning.weekly.training_envelope import TrainingPhase

BEGINNER, INTERMEDIATE, ADVANCED, EXPERT = "beginner", "intermediate", "advanced", "expert"
LEVELS = (BEGINNER, INTERMEDIATE, ADVANCED, EXPERT)
LEVEL_LABELS = {BEGINNER: "Débutant", INTERMEDIATE: "Intermédiaire", ADVANCED: "Avancé", EXPERT: "Expert"}
# Temps de course habituel par semaine (min) à partir duquel chaque niveau est proposé.
LEVEL_FLOOR_MINUTES = {BEGINNER: 0, INTERMEDIATE: 120, ADVANCED: 300, EXPERT: 480}

PRUDENT, NORMAL, HARDENED = "prudent", "normal", "hardened"
TOLERANCES = (PRUDENT, NORMAL, HARDENED)
TOLERANCE_LABELS = {PRUDENT: "Prudent", NORMAL: "Normal", HARDENED: "Endurci"}

# Temps qu'il faut au coach pour connaître un nouvel athlète.
DISCOVERY_DAYS = 42

# Séances rapides déjà « acquises » au départ, sur les trois qui mènent au volume complet.
_STARTING_SESSIONS = {ADVANCED: 2, EXPERT: 3}
_STARTING_STRENGTH = {ADVANCED: 2, EXPERT: 3}
# Renfo régulier (séances sur 10 semaines) à partir duquel le niveau déclaré reste un plancher.
_REGULAR_STRENGTH_SESSIONS = 4


@dataclass(frozen=True, slots=True)
class FatigueAlert:
    """Quand une forme très négative reste « encaissée »."""

    # Récupération de la montre (%) en dessous de laquelle elle ne l'est plus.
    recovery_minimum: float
    # Multiple du seuil critique de la forme au-delà duquel c'est toujours une alerte.
    deep_form_factor: float


_ALERTS = {
    PRUDENT: FatigueAlert(80.0, 1.5),
    NORMAL: FatigueAlert(70.0, 2.0),
    HARDENED: FatigueAlert(60.0, 2.5),
}


def fatigue_alert(tolerance: str | None) -> FatigueAlert:
    return _ALERTS.get(tolerance or NORMAL, _ALERTS[NORMAL])


def loading_weeks_allowed(usual: int, tolerance: str | None) -> int:
    """Semaines de charge d'affilée avant une semaine allégée."""

    if tolerance == PRUDENT:
        return min(usual, 2)
    if tolerance == HARDENED:
        return max(usual, 3)
    return usual


def recovery_policies(tolerance: str | None) -> dict[TrainingPhase, LoadRecoveryPolicy]:
    """Rythme des semaines allégées par phase ; une reprise garde toujours le sien."""

    if tolerance not in (PRUDENT, HARDENED):
        return DEFAULT_RECOVERY_POLICIES
    return {
        phase: policy
        if phase is TrainingPhase.RETURN_TO_TRAINING
        else replace(policy, preferred_loading_weeks=loading_weeks_allowed(policy.preferred_loading_weeks, tolerance))
        for phase, policy in DEFAULT_RECOVERY_POLICIES.items()
    }


def maximum_hard_sessions(level: str | None) -> int | None:
    """Une séance dure par semaine pour un débutant ; None : la règle habituelle."""

    return 1 if level == BEGINNER else None


def is_discovery(programme_start: date | None, today: date) -> bool:
    """Le coach ne connaît pas encore l'athlète : programme de moins de six semaines."""

    return programme_start is None or (today - programme_start).days < DISCOVERY_DAYS


def starting_sessions(level: str | None, *, discovery: bool) -> int:
    """Séances au seuil ou VMA comptées comme déjà faites au départ."""

    return _STARTING_SESSIONS.get(level or "", 0) if discovery else 0


def strength_floor(level: str | None, *, discovery: bool, done_sessions: int) -> int:
    """Niveau de renfo minimal : au départ, puis tant que l'athlète en fait régulièrement."""

    if discovery or done_sessions >= _REGULAR_STRENGTH_SESSIONS:
        return _STARTING_STRENGTH.get(level or "", 1)
    return 1
