"""Rotation des séances de qualité pour préparer un trail.

Le moteur choisit une séance de qualité générique par semaine (vitesse,
VMA, seuil). Pour une course à fort dénivelé, une semaine sur deux, cette
séance devient une séance de côte adaptée à la phase :

- base : force en côte (montées courtes et puissantes) ;
- développement : seuil en montée, puis force-endurance en côte ;
- spécifique : force-endurance en côte, et descentes techniques sur la
  seconde séance de qualité quand il y en a une.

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

_UPHILL_STIMULI = frozenset(
    {
        TrainingStimulus.UPHILL_STRENGTH,
        TrainingStimulus.UPHILL_STRENGTH_ENDURANCE,
        TrainingStimulus.UPHILL_THRESHOLD,
        TrainingStimulus.DOWNHILL_SPECIFICITY,
    }
)

_LABELS = {
    TrainingStimulus.UPHILL_STRENGTH: "force en côte",
    TrainingStimulus.UPHILL_STRENGTH_ENDURANCE: "force-endurance en côte",
    TrainingStimulus.UPHILL_THRESHOLD: "seuil en montée",
    TrainingStimulus.DOWNHILL_SPECIFICITY: "descentes techniques",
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


def _first_replacement(
    *,
    phase: TrainingPhase,
    current: TrainingStimulus,
    hill_week: bool,
) -> TrainingStimulus | None:
    if phase in {TrainingPhase.FOUNDATION, TrainingPhase.BASE}:
        return TrainingStimulus.UPHILL_STRENGTH if hill_week else None

    if phase is TrainingPhase.BUILD:
        if hill_week:
            return (
                TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
                if current is TrainingStimulus.UPHILL_THRESHOLD
                else TrainingStimulus.UPHILL_THRESHOLD
            )
        return None

    if phase is TrainingPhase.SPECIFIC:
        if hill_week:
            return TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
        return (
            TrainingStimulus.UPHILL_THRESHOLD
            if current
            in {
                TrainingStimulus.THRESHOLD,
                TrainingStimulus.UPHILL_STRENGTH_ENDURANCE,
            }
            else None
        )

    return None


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
    updated = list(slots)
    changes: list[TrainingStimulus] = []

    first = quality_indexes[0]
    current = slots[first].intent.primary_stimulus
    replacement = _first_replacement(
        phase=phase,
        current=current,
        hill_week=hill_week,
    )
    present = {
        slot.intent.primary_stimulus
        for slot in slots
    }
    if (
        replacement is not None
        and replacement is not current
        and replacement not in present
    ):
        updated[first] = _with_stimulus(slots[first], replacement)
        changes.append(replacement)

    # Seconde séance de qualité en phase spécifique : descentes.
    if (
        phase is TrainingPhase.SPECIFIC
        and len(quality_indexes) > 1
        and TrainingStimulus.DOWNHILL_SPECIFICITY not in present
    ):
        second = quality_indexes[1]
        if updated[second].intent.primary_stimulus not in _UPHILL_STIMULI:
            updated[second] = _with_stimulus(
                slots[second],
                TrainingStimulus.DOWNHILL_SPECIFICITY,
            )
            changes.append(TrainingStimulus.DOWNHILL_SPECIFICITY)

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
            TrainingModality.TRAIL_RUNNING,
            TrainingModality.RUNNING,
        ),
        required_modalities=(),
        # Côte ou descente : un terrain adapté est attendu, mais une
        # séance équivalente reste possible faute de relief.
        substitution=SubstitutionPolicy.CONDITIONAL,
        source_requirements=(),
    )
    return replace(slot, intent=intent)
