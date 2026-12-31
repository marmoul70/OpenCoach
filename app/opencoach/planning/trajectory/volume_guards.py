"""Garde-fous de volume : plafond par sortie, progression de 1,3 × la moyenne, temps donné par l’athlète.

Déplacé de service.py sans changement de comportement."""

from __future__ import annotations

from dataclasses import replace as _replace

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
from opencoach.training.load_monitoring import week_cap_minutes

# Part maximale de la sortie longue dans une semaine plafonnée.
_CAPPED_WEEK_LONG_RUN_SHARE = 0.45


def _keep_most_useful_slots(slots, cap_minutes: float):
    """Temps compté : moins de séances, plutôt que des séances écourtées.

    On garde d'abord la sortie longue et une séance de qualité.
    """

    def rank_and_minutes(slot) -> tuple[int, int]:
        stimulus = slot.intent.primary_stimulus
        if stimulus is _TrainingStimulus.LONG_ENDURANCE:
            return 0, max(60, int(cap_minutes * 0.50))
        if (
            _stimulus_load_category(stimulus)
            is _StimulusLoadCategory.QUALITY
        ):
            return 1, 60
        if stimulus is _TrainingStimulus.STRENGTH_LOWER_BODY:
            return 2, 15
        if stimulus is _TrainingStimulus.AEROBIC_ENDURANCE:
            return 3, 55
        if stimulus is _TrainingStimulus.STRENGTH_CORE:
            return 4, 15
        return 3, 40

    ordered = []
    quality_seen = False
    for position, slot in enumerate(slots):
        rank, minutes = rank_and_minutes(slot)
        if rank == 1:  # séance de qualité
            # La deuxième séance de qualité passe après les footings.
            rank = 5 if quality_seen else 1
            quality_seen = True
        ordered.append((rank, position, minutes))

    kept: set[int] = set()
    used = 0
    for _, position, minutes in sorted(ordered):
        if not kept or used + minutes <= cap_minutes:
            kept.add(position)
            used += minutes
    return tuple(
        slot for position, slot in enumerate(slots) if position in kept
    )


# Une sortie plus de 15 % au-dessus de la plus longue des 30 derniers jours
# augmente le risque de blessure de surcharge (Nielsen et al., BJSM 2025 :
# seuil de 10 % dans l'étude, 15 % choisi par l'athlète). Les hausses de
# volume de la semaine, elles, ne prédisent rien.
_NOT_RUNS = frozenset({_TrainingStimulus.STRENGTH_LOWER_BODY, _TrainingStimulus.STRENGTH_CORE})


_RUN_MODALITIES = frozenset({_TrainingModality.RUNNING, _TrainingModality.TRAIL_RUNNING})


RUN_SPIKE_SHARE = 0.15


RUN_SPIKE_MIN_STEP_MINUTES = 5


def run_spike_cap_minutes(longest_recent: float | None) -> int | None:
    """Durée maximale d'une sortie à pied, ou None sans sortie récente."""

    if longest_recent is None or longest_recent <= 0:
        return None
    raw = round(max(longest_recent * (1 + RUN_SPIKE_SHARE), longest_recent + RUN_SPIKE_MIN_STEP_MINUTES), 6)
    return int(raw // 5 * 5) or 5


def _apply_run_spike_cap(coaching, *, longest_recent: float | None):
    """Aucune sortie à pied ne dépasse le plafond (sortie longue comprise)."""

    cap = run_spike_cap_minutes(longest_recent)
    if cap is None:
        return coaching
    envelope = coaching.envelope
    slots = []
    changed = False
    for slot in envelope.session_slots:
        stimulus = slot.intent.primary_stimulus
        running = stimulus not in _NOT_RUNS and (
            not slot.intent.required_modalities
            or any(modality in _RUN_MODALITIES for modality in slot.intent.required_modalities)
        )
        maximum = slot.intent.duration_max_minutes
        if running and (maximum is None or maximum > cap):
            minimum = slot.intent.duration_min_minutes
            slot = _replace(
                slot,
                intent=_replace(
                    slot.intent,
                    duration_max_minutes=cap,
                    duration_min_minutes=min(minimum, cap) if minimum is not None else None,
                ),
            )
            changed = True
        slots.append(slot)
    long_reference = envelope.long_endurance_reference_minutes
    if long_reference is not None and long_reference > cap:
        long_reference = float(cap)
        changed = True
    if not changed:
        return coaching
    return _replace(
        coaching,
        envelope=_replace(envelope, session_slots=tuple(slots), long_endurance_reference_minutes=long_reference),
    )


def _apply_load_ramp_guard(*, coaching, chronic_weekly_minutes):
    """Pas plus de 1,3 fois la moyenne des 4 dernières semaines (ACWR)."""

    cap = week_cap_minutes(chronic_weekly_minutes)
    envelope = coaching.envelope
    target = envelope.target_duration_minutes
    if cap is None or target is None or target <= cap:
        return coaching
    long_reference = envelope.long_endurance_reference_minutes
    elevation = envelope.long_run_elevation_gain_m
    long_cap = float(int(cap * _CAPPED_WEEK_LONG_RUN_SHARE / 5) * 5)
    if long_reference is not None and long_reference > long_cap:
        if elevation is not None:
            elevation = float(round(elevation * long_cap / long_reference / 50.0) * 50)
        long_reference = long_cap
    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            target_duration_minutes=cap,
            long_endurance_reference_minutes=long_reference,
            long_run_elevation_gain_m=elevation,
            notes=envelope.notes + (
                "Reprise progressive : la semaine reste sous 1,3 fois ta "
                f"moyenne des 4 dernières semaines ({int(cap)} min au plus).",
            ),
        ),
    )


def _apply_weekly_duration_cap(
    *,
    coaching,
    cap_minutes: float | None,
):
    """Plafonne le volume d'une semaine que l'athlète a voulu réduire."""

    if cap_minutes is None or cap_minutes <= 0:
        return coaching

    envelope = coaching.envelope
    target = envelope.target_duration_minutes
    if target is not None and target <= cap_minutes:
        return coaching

    long_reference = envelope.long_endurance_reference_minutes
    long_cap = float(int(cap_minutes * _CAPPED_WEEK_LONG_RUN_SHARE / 5) * 5)
    elevation = envelope.long_run_elevation_gain_m
    if long_reference is not None and long_reference > long_cap:
        # Sortie plus courte : dénivelé réduit d'autant.
        if elevation is not None:
            elevation = float(
                round(elevation * long_cap / long_reference / 50.0) * 50
            )
        long_reference = long_cap

    return _replace(
        coaching,
        envelope=_replace(
            envelope,
            session_slots=_keep_most_useful_slots(
                envelope.session_slots, cap_minutes
            ),
            target_duration_minutes=float(cap_minutes),
            long_endurance_reference_minutes=long_reference,
            long_run_elevation_gain_m=elevation,
            notes=envelope.notes + (
                "Semaine réduite à ta demande : volume plafonné à "
                f"{int(round(cap_minutes))} min.",
            ),
        ),
    )
