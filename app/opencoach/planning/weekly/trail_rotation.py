"""Rotation des séances de qualité pour préparer un trail.

- base : vitesse ou VMA, remplacée une semaine sur deux par de la force en
  côte (montées courtes et puissantes) ;
- développement et spécifique : toujours une séance de seuil en courant, sur
  terrain roulant, et une séance de relief (force-endurance en côte, seuil en
  montée ou descentes techniques). Avec une seule séance de qualité, les deux
  alternent une semaine sur deux.

Les semaines allégées (récupération, affûtage) ne sont pas modifiées.
Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.planning.stimulus.training import (
    StimulusLoadCategory,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
    stimulus_load_category,
)
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)


# Dénivelé moyen à partir duquel une course est traitée comme un trail.
TRAIL_ELEVATION_RATIO_M_PER_KM = 15.0

_LABELS = {
    TrainingStimulus.UPHILL_STRENGTH: "force en côte",
    TrainingStimulus.UPHILL_STRENGTH_ENDURANCE: "force-endurance en côte",
    TrainingStimulus.UPHILL_THRESHOLD: "seuil en montée",
    TrainingStimulus.DOWNHILL_SPECIFICITY: "descentes techniques",
    TrainingStimulus.THRESHOLD: "seuil en courant, sur terrain roulant",
}


@dataclass(frozen=True, slots=True)
class TrailRotation:
    slots: tuple[WeeklySessionIntentSlot, ...]
    notes: tuple[str, ...] = ()


def is_trail_race(
    *,
    distance_km: float | None,
    elevation_gain_m: float | None,
) -> bool:
    """Une course est un trail au-delà de 15 m de D+ par kilomètre."""

    if not distance_km or not elevation_gain_m:
        return False
    return elevation_gain_m / distance_km >= TRAIL_ELEVATION_RATIO_M_PER_KM


def _hill_week(week_start: date) -> bool:
    """Une semaine sur deux, calée sur le calendrier."""

    return week_start.isocalendar().week % 2 == 0


def _quality_stimuli(
    *,
    phase: TrainingPhase,
    current: tuple[TrainingStimulus, ...],
    hill_week: bool,
) -> tuple[TrainingStimulus, ...]:
    """Stimulus de chaque séance de qualité de la semaine.

    Un trail se court aussi sur les parties roulantes : en développement et
    en spécifique, deux séances de qualité donnent toujours un seuil en
    courant et une séance de relief. Avec une seule, on alterne.
    """

    if phase in {TrainingPhase.FOUNDATION, TrainingPhase.BASE}:
        if hill_week and TrainingStimulus.UPHILL_STRENGTH not in current:
            return (TrainingStimulus.UPHILL_STRENGTH, *current[1:])
        return current

    if phase is TrainingPhase.BUILD:
        hill = (
            TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
            if hill_week
            else TrainingStimulus.UPHILL_THRESHOLD
        )
    elif phase is TrainingPhase.SPECIFIC:
        hill = (
            TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
            if hill_week
            else TrainingStimulus.DOWNHILL_SPECIFICITY
        )
    else:
        return current

    if len(current) == 1:
        return (hill if hill_week else TrainingStimulus.THRESHOLD,)
    return (TrainingStimulus.THRESHOLD, hill, *current[2:])


def apply_trail_rotation(
    *,
    week_start: date,
    phase: TrainingPhase,
    slots: tuple[WeeklySessionIntentSlot, ...],
    race_name: str,
    light_week: bool,
) -> TrailRotation:
    """Remplace la qualité générique par une séance de côte adaptée."""

    if light_week:
        return TrailRotation(slots=slots)

    quality_indexes = [
        index
        for index, slot in enumerate(slots)
        if stimulus_load_category(slot.intent.primary_stimulus)
        is StimulusLoadCategory.QUALITY
    ]
    if not quality_indexes:
        return TrailRotation(slots=slots)

    hill_week = _hill_week(week_start)
    current = tuple(
        slots[index].intent.primary_stimulus for index in quality_indexes
    )
    wanted = _quality_stimuli(
        phase=phase,
        current=current,
        hill_week=hill_week,
    )
    updated = list(slots)
    changes: list[TrainingStimulus] = []
    for index, before, after in zip(
        quality_indexes, current, wanted, strict=True
    ):
        if after is not before:
            updated[index] = _with_stimulus(slots[index], after)
            changes.append(after)

    if not changes:
        return TrailRotation(slots=slots)

    labels = " et ".join(_LABELS[stimulus] for stimulus in changes)
    return TrailRotation(
        slots=tuple(updated),
        notes=(
            f"Préparation trail ({race_name}) : {labels} cette semaine.",
        ),
    )


def _with_stimulus(
    slot: WeeklySessionIntentSlot,
    stimulus: TrainingStimulus,
) -> WeeklySessionIntentSlot:
    intent = replace(
        slot.intent,
        primary_stimulus=stimulus,
        secondary_stimuli=tuple(
            value
            for value in slot.intent.secondary_stimuli
            if value is not stimulus
        ),
        preferred_modalities=(
            (TrainingModality.RUNNING, TrainingModality.TRAIL_RUNNING)
            if stimulus is TrainingStimulus.THRESHOLD
            else (TrainingModality.TRAIL_RUNNING, TrainingModality.RUNNING)
        ),
        required_modalities=(),
        # Côte ou descente : un terrain adapté est attendu, mais une
        # séance équivalente reste possible faute de relief.
        substitution=SubstitutionPolicy.CONDITIONAL,
        source_requirements=(),
    )
    return replace(slot, intent=intent)
