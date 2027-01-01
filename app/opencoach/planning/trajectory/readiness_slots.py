"""Préparation des courses dans la semaine : affûtage, allure objectif, D+ de la semaine, semaine de reprise.

Déplacé de service.py sans changement de comportement."""

from __future__ import annotations

from dataclasses import replace as _replace
from typing import TYPE_CHECKING

from opencoach.planning.readiness.race_readiness import (
    build_weekly_readiness_target,
)
from opencoach.planning.readiness.weekly_vertical import (
    easy_run_elevation,
    weekly_elevation_target,
)
from opencoach.planning.stimulus.training import (
    StimulusLoadCategory as _StimulusLoadCategory,
)
from opencoach.planning.stimulus.training import (
    TrainingModality as _TrainingModality,
)
from opencoach.planning.stimulus.training import (
    TrainingStimulus as _TrainingStimulus,
)
from opencoach.planning.stimulus.training import (
    stimulus_load_category as _stimulus_load_category,
)
from opencoach.planning.trajectory.multi_week import (
    TrajectoryWeekType as _TrajectoryWeekType,
)
from opencoach.planning.weekly.race_week import (
    cap_long_run_slot,
    ensure_long_run_slot,
)
from opencoach.planning.weekly.schedule_types import Weekday as _Weekday
from opencoach.planning.weekly.trail_rotation import (
    apply_trail_rotation,
    is_trail_race,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase as _TrainingPhase,
)
from opencoach.planning.weekly.variety_rotation import (
    apply_weekend_shock,
    is_long_trail,
)

if TYPE_CHECKING:
    from opencoach.planning.trajectory.service import CurrentWeekCoachingInput



# La sortie longue suit sa cible : le reste du volume de la semaine va aux
# autres séances.
_LONG_RUN_TARGET_TOLERANCE = 1.0


def _apply_race_readiness(
    *,
    coaching,
    input_data: CurrentWeekCoachingInput,
):
    """Fait progresser sortie longue et volume vers les courses à venir.

    La trajectoire fixe la charge ; la préparation des courses impose en
    plus une sortie longue suffisante et le volume hebdomadaire qui va
    avec, quitte à dépasser le volume habituel de l'athlète.
    """

    envelope = coaching.envelope
    if envelope.phase is _TrainingPhase.RETURN_TO_TRAINING:
        return _limit_return_week(coaching)
    if not input_data.race_readiness_goals:
        return coaching

    readiness = build_weekly_readiness_target(
        week_start=envelope.week_start,
        ramp_start_week=(
            input_data.readiness_reference_date
            or input_data.trajectory_start_date
        ),
        goals=input_data.race_readiness_goals,
        capacity_long_run_minutes=(
            input_data.long_run_capacity_minutes
            or input_data.long_endurance_reference_minutes
        ),
        recovery_week=(
            envelope.week_type is not _TrajectoryWeekType.LOADING
        ),
    )
    if readiness.focus is None:
        return coaching

    # Affûtage de l'objectif déjà calculé par la trajectoire : le volume y est
    # déjà réduit, on ne le réduit pas une seconde fois.
    trajectory_taper = envelope.week_type is _TrajectoryWeekType.TAPER
    if (
        envelope.phase is _TrainingPhase.TAPER
        and envelope.week_type is _TrajectoryWeekType.LOADING
    ):
        # Affûtage d'une course de préparation : la semaine compte comme
        # légère dans le cycle de charge.
        envelope = _replace(envelope, week_type=_TrajectoryWeekType.TAPER)

    long_reference = envelope.long_endurance_reference_minutes
    target_duration = envelope.target_duration_minutes
    if target_duration is not None and not trajectory_taper:
        target_duration *= readiness.volume_factor
    if readiness.long_run_minutes is not None:
        long_reference = readiness.long_run_minutes
    if readiness.weekly_minutes_floor is not None:
        target_duration = max(
            target_duration or 0.0,
            readiness.weekly_minutes_floor,
        )

    slots = envelope.session_slots
    notes = readiness.notes
    focus = readiness.focus
    if readiness.training_run:
        # La course d'entraînement est la sortie longue de la semaine.
        slots = tuple(
            slot for slot in slots
            if slot.intent.primary_stimulus is not _TrainingStimulus.LONG_ENDURANCE
        )
    if is_trail_race(
        distance_km=focus.distance_km,
        elevation_gain_m=focus.elevation_gain_m,
    ):
        rotation = apply_trail_rotation(
            week_start=envelope.week_start,
            phase=envelope.phase,
            slots=slots,
            race_name=focus.name,
            light_week=(
                readiness.race_week
                or envelope.week_type is not _TrajectoryWeekType.LOADING
            ),
            focus=input_data.training_focus,
            single_hard=input_data.maximum_hard_sessions == 1,
        )
        slots = rotation.slots
        notes = notes + rotation.notes

    if (
        readiness.long_run_minutes is not None
        and not readiness.race_week
    ):
        slots = ensure_long_run_slot(
            week_start=envelope.week_start,
            slots=slots,
            minimum_minutes=int(readiness.long_run_minutes),
        )
        slots = cap_long_run_slot(
            slots=slots,
            maximum_minutes=int(
                round(
                    readiness.long_run_minutes
                    * _LONG_RUN_TARGET_TOLERANCE
                    / 5.0
                )
                * 5
            ),
        )

    if is_long_trail(
        distance_km=focus.distance_km,
        elevation_gain_m=focus.elevation_gain_m,
    ) and not readiness.race_week:
        shock = apply_weekend_shock(
            week_start=envelope.week_start,
            peak_week_start=readiness.peak_week_start,
            # Phase de la saison : le week-end choc demande un socle.
            phase=coaching.planned_phase,
            slots=slots,
            long_run_minutes=readiness.long_run_minutes,
            light_week=envelope.week_type is not _TrajectoryWeekType.LOADING,
        )
        slots = shock.slots
        notes = notes + shock.notes

    if envelope.phase is _TrainingPhase.TAPER or readiness.race_week:
        # Semaine de course comprise, même pour une course courte.
        slots = _freshen_taper_slots(
            slots,
            race_week=readiness.race_week,
            available_days=input_data.available_days,
        )

    weekly_vertical, easy_vertical = _weekly_vertical(
        focus=focus,
        slots=slots,
        phase=envelope.phase,
        target_duration=target_duration,
        long_run_elevation=readiness.long_run_elevation_gain_m,
        light_week=(
            readiness.race_week
            or envelope.week_type is not _TrajectoryWeekType.LOADING
        ),
        race_week=readiness.race_week,
    )

    race_pace, race_distance = None, None
    if not readiness.race_week and envelope.week_type is _TrajectoryWeekType.LOADING:
        slots, race_pace, race_distance = _race_pace_slots(
            slots, focus=focus, phase=envelope.phase, phase_week_index=envelope.phase_week_index,
        )

    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=slots,
            race_pace_seconds_per_km=race_pace,
            race_distance_km=race_distance,
            long_endurance_reference_minutes=long_reference,
            target_duration_minutes=target_duration,
            weekly_elevation_target_m=weekly_vertical,
            easy_run_elevation_gain_m=easy_vertical,
            long_run_elevation_gain_m=(
                readiness.long_run_elevation_gain_m
            ),
            long_run_rehearsal=(
                readiness.peak_week_start is not None
                and readiness.peak_week_start == readiness.week_start
            ),
            notes=envelope.notes + notes,
        ),
    )


def _race_pace_slots(slots, *, focus, phase, phase_week_index: int):
    """Semi, marathon sur route : en spécifique, la séance de seuil passe à l'allure du jour J.

    Deux séances de qualité : le seuil devient l'allure objectif chaque semaine.
    Une seule : une semaine sur deux, le seuil reste l'autre semaine.
    """

    from opencoach.planning.sessions import race_pace

    minutes = focus.target_time_minutes or focus.expected_minutes
    if phase is not _TrainingPhase.SPECIFIC or not race_pace.applies(
        distance_km=focus.distance_km, elevation_gain_m=focus.elevation_gain_m, minutes=minutes,
    ):
        return slots, None, None
    quality = [
        slot for slot in slots
        if _stimulus_load_category(slot.intent.primary_stimulus) is _StimulusLoadCategory.QUALITY
    ]
    threshold = next((slot for slot in quality if slot.intent.primary_stimulus is _TrainingStimulus.THRESHOLD), None)
    if threshold is None or (len(quality) < 2 and phase_week_index % 2 == 0):
        return slots, None, None
    replaced = tuple(
        _replace(
            slot,
            intent=_replace(
                slot.intent,
                primary_stimulus=_TrainingStimulus.RACE_SPECIFIC,
                secondary_stimuli=tuple(
                    item for item in slot.intent.secondary_stimuli if item is not _TrainingStimulus.RACE_SPECIFIC
                ),
                required_modalities=(_TrainingModality.RUNNING,),
                preferred_modalities=(_TrainingModality.RUNNING,),
            ),
        )
        if slot is threshold
        else slot
        for slot in slots
    )
    pace = race_pace.pace_seconds_per_km(distance_km=focus.distance_km, minutes=minutes)
    return replaced, pace, focus.distance_km


# Footing sans durée connue à ce stade : durée habituelle.
_EASY_RUN_DEFAULT_MINUTES = 45


def _weekly_vertical(
    *,
    focus,
    slots,
    phase,
    target_duration,
    long_run_elevation,
    light_week: bool,
    race_week: bool,
):
    """D+ de la semaine en préparation trail, et sa part pour chaque footing."""

    if race_week or not target_duration or not is_trail_race(
        distance_km=focus.distance_km,
        elevation_gain_m=focus.elevation_gain_m,
    ):
        return None, None
    weekly = weekly_elevation_target(
        focus,
        running_minutes=target_duration,
        phase=phase,
        light_week=light_week,
    )
    easy = tuple(
        float(
            slot.intent.duration_max_minutes
            or slot.duration_available_minutes
            or _EASY_RUN_DEFAULT_MINUTES
        )
        for slot in slots
        if slot.intent.primary_stimulus is _TrainingStimulus.AEROBIC_EASY
    )
    hills = sum(
        1 for slot in slots
        if slot.intent.primary_stimulus in _HILL_STIMULI
    )
    return weekly, easy_run_elevation(
        weekly_target_m=weekly,
        long_run_elevation_m=long_run_elevation,
        hill_sessions=hills,
        easy_runs_minutes=easy,
    )


_HILL_STIMULI = frozenset({
    _TrainingStimulus.UPHILL_STRENGTH,
    _TrainingStimulus.UPHILL_STRENGTH_ENDURANCE,
    _TrainingStimulus.UPHILL_THRESHOLD,
})


# Affûtage : durées maximales d'un footing et de la séance de rappel.
_TAPER_EASY_MINUTES = 60


_TAPER_QUALITY_MINUTES = 55


def _freshen_taper_slots(slots, *, race_week: bool, available_days):
    """Affûtage : séances courtes, rappel d'intensité loin de la sortie longue."""

    def is_quality(slot) -> bool:
        return (
            _stimulus_load_category(slot.intent.primary_stimulus)
            is _StimulusLoadCategory.QUALITY
        )

    def capped(slot):
        if is_quality(slot):
            limit = _TAPER_QUALITY_MINUTES
        elif slot.intent.primary_stimulus is _TrainingStimulus.AEROBIC_EASY:
            limit = _TAPER_EASY_MINUTES
        else:
            return slot
        intent = slot.intent
        return _replace(
            slot,
            intent=_replace(
                intent,
                duration_min_minutes=min(
                    intent.duration_min_minutes or limit, limit
                ),
                duration_max_minutes=min(
                    intent.duration_max_minutes or limit, limit
                ),
            ),
        )

    updated = [capped(slot) for slot in slots]
    if race_week:
        # Les jours y sont déjà choisis d'après la date de la course.
        return tuple(updated)

    # Lundi suit la sortie longue du dimanche : on échange avec un footing,
    # ou on prend un jour libre en milieu de semaine.
    monday = [i for i, slot in enumerate(updated) if slot.day is _Weekday.MONDAY]
    quality = next((i for i in monday if is_quality(updated[i])), None)
    easy = next(
        (
            i
            for i, slot in enumerate(updated)
            if slot.day
            in (_Weekday.TUESDAY, _Weekday.WEDNESDAY, _Weekday.THURSDAY)
            and slot.intent.primary_stimulus is _TrainingStimulus.AEROBIC_EASY
        ),
        None,
    )
    if quality is not None and easy is not None:
        updated[quality], updated[easy] = (
            _replace(updated[quality], day=updated[easy].day),
            _replace(updated[easy], day=updated[quality].day),
        )
    elif quality is not None:
        taken = {slot.day for slot in updated}
        free = next(
            (
                day
                for day in (
                    _Weekday.WEDNESDAY,
                    _Weekday.TUESDAY,
                    _Weekday.THURSDAY,
                )
                if day in available_days and day not in taken
            ),
            None,
        )
        if free is not None:
            updated[quality] = _replace(updated[quality], day=free)
    return tuple(updated)


# Reprise après un arrêt : sortie la plus longue et part du volume habituel.
_RETURN_LONGEST_RUN_MINUTES = 60.0


_RETURN_VOLUME_FACTOR = 0.60


def _limit_return_week(coaching):
    """Reprise : pas de sortie longue ni de volume dictés par une course."""

    envelope = coaching.envelope
    target = envelope.target_duration_minutes
    reference = envelope.long_endurance_reference_minutes
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            target_duration_minutes=(
                None
                if target is None
                else round(target * _RETURN_VOLUME_FACTOR, 1)
            ),
            long_endurance_reference_minutes=(
                None
                if reference is None
                else min(reference, _RETURN_LONGEST_RUN_MINUTES)
            ),
            session_slots=tuple(
                _replace(
                    slot,
                    intent=_replace(
                        slot.intent,
                        duration_min_minutes=min(
                            slot.intent.duration_min_minutes or 20, 30
                        ),
                        duration_max_minutes=min(
                            slot.intent.duration_max_minutes
                            or int(_RETURN_LONGEST_RUN_MINUTES),
                            int(_RETURN_LONGEST_RUN_MINUTES),
                        ),
                    ),
                )
                for slot in envelope.session_slots
            ),
        ),
    )
