"""Échauffement et retour au calme : des minimums, jamais rognés.

Règle de l'athlète : toute course qui a un échauffement en a un d'au moins
20 min, et un retour au calme d'au moins 10 min. Plutôt que de prendre ce
temps sur le travail, la séance dure plus longtemps. L'endurance facile et la
récupération se courent d'une traite ; le renforcement n'est pas concerné.
"""

from __future__ import annotations

from dataclasses import replace

from opencoach.planning.sessions.intent import SessionIntentImportance
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot

WARMUP_MINUTES = 20
COOLDOWN_MINUTES = 10
_AROUND_WORK = WARMUP_MINUTES + COOLDOWN_MINUTES

# Travail en dessous duquel la séance ne sert plus à rien.
_LEAST_WORK_MINUTES = 15

# Durée totale à viser au minimum, travail compris.
_SESSION_MINUTES: dict[TrainingStimulus, int] = {
    TrainingStimulus.AEROBIC_ENDURANCE: _AROUND_WORK + 25,
    TrainingStimulus.LONG_ENDURANCE: _AROUND_WORK + _LEAST_WORK_MINUTES,
    TrainingStimulus.THRESHOLD: _AROUND_WORK + 25,
    TrainingStimulus.VO2MAX: _AROUND_WORK + 25,
    TrainingStimulus.SPEED_DEVELOPMENT: _AROUND_WORK + 25,
    TrainingStimulus.UPHILL_THRESHOLD: _AROUND_WORK + 25,
    TrainingStimulus.UPHILL_STRENGTH: _AROUND_WORK + 25,
    TrainingStimulus.UPHILL_STRENGTH_ENDURANCE: _AROUND_WORK + 25,
    TrainingStimulus.DOWNHILL_SPECIFICITY: _AROUND_WORK + 25,
    TrainingStimulus.RACE_SPECIFIC: _AROUND_WORK + 30,
    # Veille de course : quelques accélérations, sans plus.
    TrainingStimulus.PRE_RACE_ACTIVATION: _AROUND_WORK + 10,
}


def has_warmup(stimulus: TrainingStimulus) -> bool:
    return stimulus in _SESSION_MINUTES


def minimum_session_minutes(stimulus: TrainingStimulus) -> int:
    """Durée totale minimale d'une séance avec échauffement ; 0 sinon."""

    return _SESSION_MINUTES.get(stimulus, 0)


def with_room_for_warmup(slot: WeeklySessionIntentSlot) -> WeeklySessionIntentSlot:
    """Créneau assez long pour la séance ; footing facile si le temps manque."""

    intent = slot.intent
    wanted = minimum_session_minutes(intent.primary_stimulus)
    if not wanted:
        return slot
    available = slot.duration_available_minutes
    if available is not None and available < wanted:
        if available < min(wanted, _AROUND_WORK + _LEAST_WORK_MINUTES):
            return replace(
                slot,
                intent=replace(
                    intent,
                    primary_stimulus=TrainingStimulus.AEROBIC_EASY,
                    secondary_stimuli=(),
                    importance=SessionIntentImportance.SUPPORT,
                    duration_min_minutes=min(intent.duration_min_minutes or 15, available),
                    source_requirements=(),
                ),
            )
        wanted = available
    maximum = intent.duration_max_minutes
    return replace(
        slot,
        intent=replace(
            intent,
            duration_min_minutes=max(intent.duration_min_minutes or 0, wanted),
            duration_max_minutes=None if maximum is None else max(maximum, wanted),
        ),
    )
