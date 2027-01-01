"""Rotation des séances de qualité pour préparer un trail.

- base : vitesse ou VMA, remplacée une semaine sur deux par de la force en
  côte (montées courtes et puissantes) ;
- développement et spécifique : une séance « en courant », sur terrain
  roulant, qui tourne sur trois semaines entre seuil 2, VMA et sortie rythme
  au seuil 1 (demande de l'athlète : toute la gamme d'intensités, aussi en
  trail, pour apprendre à courir longtemps), et une séance de relief
  (force-endurance en côte, seuil en montée ou descentes techniques). Avec
  une seule séance de qualité, la séance en courant et le relief alternent.

Les semaines allégées (récupération, affûtage) ne sont pas modifiées.
Une priorité de bloc (``training_focus.py``) fait revenir plus souvent la séance
qui travaille le point faible, sans changer le nombre de séances dures.
Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from opencoach.planning.weekly.variety_rotation import SV1_MAX_MINUTES, SV1_MIN_MINUTES
from opencoach.planning.weekly.week_number import continuous_week_number
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.planning.weekly.training_focus import (
    CLIMB,
    DESCENT,
    FOCUS_LABELS,
    RELIEF_FOCUSES,
    focused_cycle,
    two_weeks_in_three,
)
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
    TrainingStimulus.THRESHOLD: "seuil 2 en courant, sur terrain roulant",
    TrainingStimulus.VO2MAX: "VMA en courant",
    TrainingStimulus.AEROBIC_ENDURANCE: "sortie rythme au seuil 1",
}

# Séance « en courant » de la semaine, sur un cycle de trois semaines.
# Développement : la VMA d'abord, tant que la course est loin ; spécifique :
# le seuil et l'allure longue d'abord, la VMA en entretien.
_RUNNING_CYCLE = {
    TrainingPhase.BUILD: (
        TrainingStimulus.VO2MAX,
        TrainingStimulus.THRESHOLD,
        TrainingStimulus.AEROBIC_ENDURANCE,
    ),
    TrainingPhase.SPECIFIC: (
        TrainingStimulus.THRESHOLD,
        TrainingStimulus.AEROBIC_ENDURANCE,
        TrainingStimulus.VO2MAX,
    ),
}


def running_stimulus(
    phase: TrainingPhase,
    week_start: date,
    *,
    focus: str | None = None,
    alternating: bool = False,
) -> TrainingStimulus:
    """Séance en courant de la semaine : seuil 2, VMA ou sortie rythme.

    ``alternating`` : une seule séance dure par semaine, en courant ou en
    relief. Avec une priorité, le cycle avance alors d'un cran par séance en
    courant, sinon il retomberait toujours sur la même.
    """

    cycle = _RUNNING_CYCLE.get(phase)
    if cycle is None:
        return TrainingStimulus.THRESHOLD
    cycle = focused_cycle(cycle, focus)
    number = continuous_week_number(week_start)
    if alternating and focus in FOCUS_LABELS:
        number //= 3 if focus in RELIEF_FOCUSES else 2
    return cycle[number % len(cycle)]


# Séances en courant, sur terrain roulant.
_ROLLING_STIMULI = frozenset({
    TrainingStimulus.THRESHOLD,
    TrainingStimulus.VO2MAX,
    TrainingStimulus.AEROBIC_ENDURANCE,
})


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

    return continuous_week_number(week_start) % 2 == 0


def _quality_stimuli(
    *,
    phase: TrainingPhase,
    current: tuple[TrainingStimulus, ...],
    hill_week: bool,
    running: TrainingStimulus = TrainingStimulus.THRESHOLD,
    focus: str | None = None,
    often: bool = False,
) -> tuple[TrainingStimulus, ...]:
    """Stimulus de chaque séance de qualité de la semaine.

    Un trail se court aussi sur les parties roulantes : en développement et
    en spécifique, deux séances de qualité donnent toujours une séance en
    courant (seuil 2, VMA ou sortie rythme) et une séance de relief. Avec
    une seule, on alterne.

    ``often`` : deux semaines sur trois, celles où la priorité (montée ou
    descente) passe devant.
    """

    relief_week = often if focus in RELIEF_FOCUSES else hill_week

    if phase in {TrainingPhase.FOUNDATION, TrainingPhase.BASE}:
        if (often if focus == CLIMB else hill_week) and TrainingStimulus.UPHILL_STRENGTH not in current:
            return (TrainingStimulus.UPHILL_STRENGTH, *current[1:])
        return current

    if phase is TrainingPhase.BUILD:
        hill = (
            TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
            if hill_week
            else TrainingStimulus.UPHILL_THRESHOLD
        )
        if focus == DESCENT and not hill_week:
            hill = TrainingStimulus.DOWNHILL_SPECIFICITY
    elif phase is TrainingPhase.SPECIFIC:
        hill = (
            TrainingStimulus.UPHILL_STRENGTH_ENDURANCE
            if (
                often if focus == CLIMB else not often if focus == DESCENT else hill_week
            )
            else TrainingStimulus.DOWNHILL_SPECIFICITY
        )
    else:
        return current

    if len(current) == 1:
        return (hill if relief_week else running,)
    return (running, hill, *current[2:])


def apply_trail_rotation(
    *,
    week_start: date,
    phase: TrainingPhase,
    slots: tuple[WeeklySessionIntentSlot, ...],
    race_name: str,
    light_week: bool,
    focus: str | None = None,
    single_hard: bool = False,
) -> TrailRotation:
    """Remplace la qualité générique par une séance de côte adaptée.

    ``focus`` : priorité du bloc. ``single_hard`` : une seule séance dure sera
    gardée dans la semaine (débutant).
    """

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
        running=running_stimulus(
            phase,
            week_start,
            focus=focus,
            alternating=single_hard or len(quality_indexes) == 1,
        ),
        focus=focus,
        often=two_weeks_in_three(week_start),
    )
    updated = list(slots)
    changes: list[TrainingStimulus] = []
    for index, before, after in zip(
        quality_indexes, current, wanted, strict=True
    ):
        if after is not before:
            updated[index] = with_stimulus(slots[index], after)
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


# Séances en côte ou en descente.
RELIEF_STIMULI = frozenset({
    TrainingStimulus.UPHILL_STRENGTH,
    TrainingStimulus.UPHILL_STRENGTH_ENDURANCE,
    TrainingStimulus.UPHILL_THRESHOLD,
    TrainingStimulus.DOWNHILL_SPECIFICITY,
})


def with_stimulus(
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
            if stimulus in _ROLLING_STIMULI
            else (TrainingModality.TRAIL_RUNNING, TrainingModality.RUNNING)
        ),
        required_modalities=(),
        # Côte ou descente : un terrain adapté est attendu, mais une
        # séance équivalente reste possible faute de relief.
        substitution=SubstitutionPolicy.CONDITIONAL,
        source_requirements=(),
    )
    if stimulus is TrainingStimulus.AEROBIC_ENDURANCE:
        # Sortie rythme : bornée comme toute séance au seuil 1.
        intent = replace(
            intent,
            duration_min_minutes=SV1_MIN_MINUTES,
            duration_max_minutes=SV1_MAX_MINUTES,
        )
    return replace(slot, intent=intent)
