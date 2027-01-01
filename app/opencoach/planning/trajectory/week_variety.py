"""Forme de la semaine : alternance du dernier bloc, lignes droites, seuil 1, veille de sortie longue, 72 h après 50 ans, objectifs doux.

Déplacé de service.py sans changement de comportement."""

from __future__ import annotations

from dataclasses import replace as _replace

from opencoach.planning.sessions.duration.allocator import (
    useful_week_minutes as _useful_week_minutes,
)
from opencoach.planning.stimulus.training import (
    StimulusLoadCategory as _StimulusLoadCategory,
)
from opencoach.planning.stimulus.training import (
    TrainingStimulus as _TrainingStimulus,
)
from opencoach.planning.stimulus.training import (
    stimulus_load_category as _stimulus_load_category,
)
from opencoach.planning.trajectory.coaching_phase_allocation import SHORT_RACE_MAX_KM
from opencoach.planning.trajectory.multi_week import (
    TrajectoryWeekType as _TrajectoryWeekType,
)
from opencoach.planning.weekly.race_week import (
    cap_long_run_slot,
)
from opencoach.planning.weekly.schedule_types import Weekday as _Weekday
from opencoach.planning.weekly.trail_rotation import (
    RELIEF_STIMULI,
    is_trail_race,
    with_stimulus,
)
from opencoach.planning.weekly.training_focus import (
    ENDURANCE,
    RELIEF_FOCUSES,
    RUNNING_FOCUS,
    two_weeks_in_three,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase as _TrainingPhase,
)
from opencoach.planning.weekly.week_number import (
    continuous_week_number as _continuous_week_number,
)
from opencoach.planning.weekly.variety_rotation import (
    add_strides,
    apply_sv1_rotation,
)

# Dernier bloc avant l'objectif : semaines « intensité » (deux séances dures,
# sortie longue un peu plus courte) et « volume » (une seule séance dure, la
# séance en courant au seuil 1, sortie longue complète). Le cycle de trois
# semaines de la séance en courant donne l'alternance ; la semaine du pic
# garde toujours sa sortie longue.
_ALTERNATION_MAX_WEEKS = 8


_INTENSITY_WEEK_LONG_RUN_FACTOR = 0.90


def _alternate_specific_weeks(coaching, *, input_data):
    envelope = coaching.envelope
    if (
        envelope.phase is not _TrainingPhase.SPECIFIC
        or envelope.week_type is not _TrajectoryWeekType.LOADING
        or envelope.long_run_rehearsal
    ):
        return coaching
    upcoming = sorted(
        (goal for goal in input_data.race_readiness_goals if goal.race_date >= envelope.week_start),
        key=lambda goal: goal.race_date,
    )
    if not upcoming or not upcoming[0].primary:
        # Une course de préparation passe d'abord : son bloc à elle.
        return coaching
    weeks_left = (upcoming[0].race_date - envelope.week_start).days // 7
    if not 2 <= weeks_left <= _ALTERNATION_MAX_WEEKS:
        return coaching
    slots = envelope.session_slots
    hard = sum(
        1 for slot in slots
        if _stimulus_load_category(slot.intent.primary_stimulus) is _StimulusLoadCategory.QUALITY
    )
    long_slot = next(
        (slot for slot in slots if slot.intent.primary_stimulus is _TrainingStimulus.LONG_ENDURANCE),
        None,
    )
    if long_slot is None:
        return coaching
    if hard < 2:
        return _replace(
            coaching,
            envelope=_replace(
                envelope,
                notes=envelope.notes + (
                    "Semaine « volume » : une seule séance dure, sortie longue complète.",
                ),
            ),
        )
    reference = (
        envelope.long_endurance_reference_minutes
        or long_slot.intent.duration_min_minutes
    )
    if not reference:
        return coaching
    shorter = int(reference * _INTENSITY_WEEK_LONG_RUN_FACTOR / 5) * 5
    elevation = envelope.long_run_elevation_gain_m
    if elevation is not None:
        elevation = float(round(elevation * shorter / reference / 50.0) * 50)
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=cap_long_run_slot(slots=slots, maximum_minutes=shorter),
            long_endurance_reference_minutes=float(shorter),
            long_run_elevation_gain_m=elevation,
            notes=envelope.notes + (
                "Semaine « intensité » : deux séances dures, sortie longue un peu plus courte.",
            ),
        ),
    )


def _add_strides(coaching):
    """Un footing par semaine de travail finit par des lignes droites."""

    envelope = coaching.envelope
    slots = add_strides(
        envelope.session_slots,
        phase=envelope.phase,
        light_week=envelope.week_type is not _TrajectoryWeekType.LOADING,
    )
    if slots == envelope.session_slots:
        return coaching
    return _replace(coaching, envelope=_replace(envelope, session_slots=slots))


def _apply_sv1_rotation(coaching, *, focus: str | None = None):
    """Une semaine sur deux (chaque semaine si l'endurance est la priorité), un footing passe au seuil 1."""

    envelope = coaching.envelope
    rotation = apply_sv1_rotation(
        week_start=envelope.week_start,
        phase=envelope.phase,
        slots=envelope.session_slots,
        light_week=envelope.week_type is not _TrajectoryWeekType.LOADING,
        every_week=focus == ENDURANCE,
    )
    if rotation.slots == envelope.session_slots:
        return coaching
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=rotation.slots,
            notes=envelope.notes + rotation.notes,
        ),
    )


# Sortie longue devant laquelle la veille reste facile.
_BIG_LONG_RUN_MINUTES = 120


_BIG_LONG_RUN_ELEVATION_M = 600


def _protect_long_run_eve(coaching, *, available_days):
    """Rien de dur la veille d'une grosse sortie longue.

    La séance de qualité ou le renforcement des jambes est échangé avec un
    footing, sinon placé un jour libre, sinon remplacé par un footing.
    """

    envelope = coaching.envelope
    if (
        (envelope.long_endurance_reference_minutes or 0) < _BIG_LONG_RUN_MINUTES
        and (envelope.long_run_elevation_gain_m or 0) < _BIG_LONG_RUN_ELEVATION_M
    ):
        return coaching

    week = list(_Weekday)
    slots = list(envelope.session_slots)
    long_days = {
        slot.day
        for slot in slots
        if slot.intent.primary_stimulus is _TrainingStimulus.LONG_ENDURANCE
    }
    eves = {
        week[week.index(day) - 1] for day in long_days if week.index(day) > 0
    }
    # Le lendemain non plus (lundi après un dimanche) : jambes encore lourdes.
    avoided = long_days | eves | {
        week[(week.index(day) + 1) % len(week)] for day in long_days
    }

    def is_quality(slot) -> bool:
        return (
            _stimulus_load_category(slot.intent.primary_stimulus)
            is _StimulusLoadCategory.QUALITY
        )

    def moved(slot, day, available_minutes):
        minimum = slot.intent.duration_min_minutes
        if minimum is not None and available_minutes is not None:
            minimum = min(minimum, available_minutes)
        return _replace(
            slot,
            day=day,
            duration_available_minutes=available_minutes,
            intent=_replace(slot.intent, duration_min_minutes=minimum),
        )

    removed: set[int] = set()
    for index, slot in enumerate(slots):
        legs = (
            slot.intent.primary_stimulus is _TrainingStimulus.STRENGTH_LOWER_BODY
        )
        if slot.day not in eves or not (is_quality(slot) or legs):
            continue
        hard_days = {
            other.day
            for position, other in enumerate(slots)
            if position != index and is_quality(other)
        }

        def next_to_hard(day) -> int:
            """Préfère un jour qui ne touche pas une autre séance dure."""
            return sum(
                abs(week.index(day) - week.index(hard)) == 1
                for hard in hard_days
            )

        # Le renforcement, lui, peut suivre la sortie longue.
        closed = (long_days | eves) if legs else avoided | hard_days
        easy = min(
            (
                position
                for position, other in enumerate(slots)
                if other.intent.primary_stimulus is _TrainingStimulus.AEROBIC_EASY
                and other.day not in closed
            ),
            key=lambda position: next_to_hard(slots[position].day),
            default=None,
        )
        free = min(
            (
                day
                for day in week
                if day in available_days
                and day not in closed
                and day not in {other.day for other in slots}
            ),
            key=next_to_hard,
            default=None,
        )
        if legs:
            # Le renforcement peut partager le jour d'un footing.
            if easy is not None:
                slots[index] = moved(
                    slot,
                    slots[easy].day,
                    slots[easy].duration_available_minutes,
                )
            elif free is not None:
                slots[index] = moved(slot, free, None)
            else:
                removed.add(index)
        elif easy is not None:
            other = slots[easy]
            slots[index] = moved(slot, other.day, other.duration_available_minutes)
            slots[easy] = moved(other, slot.day, slot.duration_available_minutes)
        elif free is not None:
            slots[index] = moved(slot, free, None)
        else:
            slots[index] = _replace(
                slot,
                intent=_replace(
                    slot.intent,
                    primary_stimulus=_TrainingStimulus.AEROBIC_EASY,
                    secondary_stimuli=(),
                    duration_min_minutes=30,
                    duration_max_minutes=45,
                ),
            )

    updated = tuple(
        slot for position, slot in enumerate(slots) if position not in removed
    )
    if updated == envelope.session_slots:
        return coaching
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=updated,
            notes=envelope.notes
            + ("Veille de grosse sortie longue gardée facile.",),
        ),
    )


def _apply_running_focus(coaching, *, input_data):
    """Course sur route : la seule séance dure travaille la priorité deux semaines sur trois.

    Avec deux séances dures, seuil et VMA sont déjà là chaque semaine. Les
    dernières semaines d'un semi ou d'un marathon gardent l'allure du jour J.
    """

    wanted = RUNNING_FOCUS.get(input_data.training_focus or "")
    envelope = coaching.envelope
    upcoming = sorted(
        (goal for goal in input_data.race_readiness_goals if goal.race_date >= envelope.week_start),
        key=lambda goal: goal.race_date,
    )
    if (
        wanted not in (_TrainingStimulus.THRESHOLD, _TrainingStimulus.VO2MAX)
        or envelope.week_type is not _TrajectoryWeekType.LOADING
        or not upcoming
        or is_trail_race(distance_km=upcoming[0].distance_km, elevation_gain_m=upcoming[0].elevation_gain_m)
        or not (
            envelope.phase in {_TrainingPhase.BASE, _TrainingPhase.BUILD}
            or (envelope.phase is _TrainingPhase.SPECIFIC and upcoming[0].distance_km <= SHORT_RACE_MAX_KM)
        )
        or not two_weeks_in_three(envelope.week_start)
    ):
        return coaching
    hard = [
        position
        for position, slot in enumerate(envelope.session_slots)
        if _stimulus_load_category(slot.intent.primary_stimulus) is _StimulusLoadCategory.QUALITY
    ]
    if len(hard) != 1:
        return coaching
    slots = list(envelope.session_slots)
    current = slots[hard[0]].intent.primary_stimulus
    if current is wanted or current not in (_TrainingStimulus.THRESHOLD, _TrainingStimulus.VO2MAX):
        return coaching
    slots[hard[0]] = with_stimulus(slots[hard[0]], wanted)
    return _replace(coaching, envelope=_replace(envelope, session_slots=tuple(slots)))


def _limit_hard_sessions(coaching, *, maximum: int | None, focus: str | None = None):
    """Débutant : une séance dure par semaine, les autres deviennent des footings.

    Une semaine sur deux garde la première, l'autre la seconde : en trail, le
    travail en courant et celui en relief alternent.
    """

    envelope = coaching.envelope
    hard = [
        position
        for position, slot in enumerate(envelope.session_slots)
        if _stimulus_load_category(slot.intent.primary_stimulus) is _StimulusLoadCategory.QUALITY
    ]
    if maximum is None or len(hard) <= maximum:
        return coaching
    turn = _continuous_week_number(envelope.week_start) % len(hard)
    if focus in RELIEF_FOCUSES:
        # Priorité au relief : la séance de côte ou de descente deux semaines sur trois.
        relief = [
            index for index, position in enumerate(hard)
            if envelope.session_slots[position].intent.primary_stimulus in RELIEF_STIMULI
        ]
        running = [index for index in range(len(hard)) if index not in relief]
        if relief and running:
            turn = relief[0] if two_weeks_in_three(envelope.week_start) else running[0]
    kept = set((hard[turn:] + hard[:turn])[:maximum])
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=tuple(
                _replace(
                    slot,
                    intent=_replace(
                        slot.intent,
                        primary_stimulus=_TrainingStimulus.AEROBIC_EASY,
                        secondary_stimuli=(),
                        duration_min_minutes=30,
                        duration_max_minutes=45,
                    ),
                )
                if position in hard and position not in kept
                else slot
                for position, slot in enumerate(envelope.session_slots)
            ),
            notes=envelope.notes + ("Niveau débutant : une séance dure dans la semaine.",),
        ),
    )


def _space_masters_hard_sessions(coaching, *, input_data):
    """50 ans et plus : 72 h entre deux séances dures, rien de dur autour de la sortie longue."""

    from opencoach.planning.weekly.masters_spacing import (
        is_masters,
        space_hard_sessions,
    )

    if not is_masters(input_data.athlete_age):
        return coaching
    envelope = coaching.envelope
    slots, changed = space_hard_sessions(envelope.session_slots, available_days=input_data.available_days)
    if not changed:
        return coaching
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=slots,
            notes=envelope.notes + ("Après 50 ans : 72 h entre deux séances dures.",),
        ),
    )


def _ensure_useful_sessions(coaching):
    """Relève un peu le volume quand une séance de qualité serait tronquée.

    Sans cela, la sortie longue prend tout le budget et la séance de qualité
    tombe à 30 minutes, échauffement compris.
    """

    envelope = coaching.envelope
    target = envelope.target_duration_minutes
    if target is None or envelope.week_type is not _TrajectoryWeekType.LOADING:
        return coaching
    if not any(
        _stimulus_load_category(slot.intent.primary_stimulus)
        is _StimulusLoadCategory.QUALITY
        for slot in envelope.session_slots
    ):
        return coaching
    useful = _useful_week_minutes(
        slots=envelope.session_slots,
        long_endurance_minutes=envelope.long_endurance_reference_minutes,
    )
    # Au plus 15 % au-dessus de la cible : la progression reste prudente.
    raised = min(useful, target * 1.15)
    if raised <= target:
        return coaching
    return _replace(
        coaching,
        envelope=_replace(envelope, target_duration_minutes=raised),
    )


def _apply_gentle_goal(coaching, *, input_data):
    """Reprise, remise en forme, partir de zéro : volume réduit, marche-course.

    Seulement sans course principale. « Partir de zéro » garde trois sorties
    de course au plus (marche-course, réparties dans la semaine) et le renfo.
    """

    from opencoach.planning.sessions.run_walk import (
        RUN_WALK_SESSIONS_PER_WEEK,
        RUN_WALK_WEEKS,
    )
    from opencoach.planning.training_goal import (
        RESTART,
        RESTART_EASY_MIN_MINUTES,
        ZERO,
        gentle_volume_factor,
        restart_easy_max_minutes,
    )

    goal = input_data.training_goal
    if goal is None or input_data.target_race_date is not None:
        return coaching
    envelope = coaching.envelope
    factor = gentle_volume_factor(goal, input_data.training_goal_week)
    changes = {}
    if factor is not None:
        if envelope.target_duration_minutes is not None:
            changes["target_duration_minutes"] = round(envelope.target_duration_minutes * factor)
        if envelope.long_endurance_reference_minutes is not None:
            changes["long_endurance_reference_minutes"] = round(envelope.long_endurance_reference_minutes * factor)
        for field_name in ("target_load", "load_min", "load_max"):
            value = getattr(envelope, field_name)
            if value is not None:
                changes[field_name] = value * factor
    if goal == RESTART:
        # Footings courts qui s'allongent de semaine en semaine.
        longest = restart_easy_max_minutes(input_data.training_goal_week)
        changes["session_slots"] = tuple(
            _replace(
                slot,
                intent=_replace(
                    slot.intent,
                    duration_min_minutes=RESTART_EASY_MIN_MINUTES,
                    duration_max_minutes=longest,
                ),
            )
            if slot.intent.primary_stimulus in _RUNNING_STIMULI
            else slot
            for slot in envelope.session_slots
        )
    if goal == ZERO:
        week = min(max(input_data.training_goal_week or 1, 1), RUN_WALK_WEEKS)
        changes["run_walk_week"] = week
        changes["session_slots"] = _spread_running_slots(envelope.session_slots, RUN_WALK_SESSIONS_PER_WEEK)
    if not changes:
        return coaching
    return _replace(coaching, envelope=_replace(envelope, **changes))


_RUNNING_STIMULI = frozenset({
    _TrainingStimulus.RECOVERY,
    _TrainingStimulus.AEROBIC_EASY,
    _TrainingStimulus.AEROBIC_ENDURANCE,
    _TrainingStimulus.LONG_ENDURANCE,
})


def _spread_running_slots(slots, keep: int):
    """Garde ``keep`` sorties de course réparties dans la semaine (renfo intact)."""

    from opencoach.planning.weekly.schedule_types import Weekday

    order = list(Weekday)
    running = sorted(
        (slot for slot in slots if slot.intent.primary_stimulus in _RUNNING_STIMULI),
        key=lambda slot: order.index(slot.day),
    )
    if len(running) <= keep:
        return slots
    chosen = {running[round(index * (len(running) - 1) / (keep - 1))].slot_id for index in range(keep)}
    return tuple(
        slot for slot in slots
        if slot.intent.primary_stimulus not in _RUNNING_STIMULI or slot.slot_id in chosen
    )
