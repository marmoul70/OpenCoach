"""Orchestration de la génération hebdomadaire OpenCoach."""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date, timedelta

from opencoach.planning.course_terrain import CourseTerrain
from opencoach.planning.sessions.variant_preferences import VariantPreferences
from opencoach.planning.sessions.prescription.intervals import work_seconds_of
from opencoach.planning.physiology.snapshot import (
    PhysiologicalCalibrationSnapshot,
)
from opencoach.planning.sessions.generator_port import (
    SessionGeneratorPort,
    SessionGenerationRequest,
)
from opencoach.planning.stimulus.training import (
    TrainingStimulus,
)
from opencoach.planning.sessions.duration.warmup import with_room_for_warmup
from opencoach.planning.sessions.duration import (
    allocate_session_durations,
    lengthen_established_quality,
    make_room_for_long_run,
)
from opencoach.planning.weekly.schedule_types import (
    Weekday,
)
from opencoach.planning.trajectory.multi_week import TrajectoryWeekType
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
    WeeklyTrainingEnvelope,
)

from .models import (
    GeneratedTrainingSession,
    GeneratedTrainingWeek,
)


# Séances qui suivent le relief de la course visée.
_TERRAIN_STIMULI = frozenset({
    TrainingStimulus.UPHILL_THRESHOLD,
    TrainingStimulus.UPHILL_STRENGTH,
    TrainingStimulus.UPHILL_STRENGTH_ENDURANCE,
    TrainingStimulus.DOWNHILL_SPECIFICITY,
})


class WeeklyTrainingGenerationError(
    RuntimeError
):
    """Erreur métier pendant la génération hebdomadaire."""


@dataclass(slots=True)
class WeeklyTrainingGenerationService:
    """Transforme une enveloppe hebdomadaire en séances concrètes."""

    session_generator: SessionGeneratorPort

    def generate(
        self,
        *,
        envelope: WeeklyTrainingEnvelope,
        physiology: (
            PhysiologicalCalibrationSnapshot
            | None
        ) = None,
        athlete_context: str | None = None,
        additional_context: tuple[
            str,
            ...,
        ] = (),
        course_terrain: CourseTerrain | None = None,
        variant_preferences: VariantPreferences | None = None,
    ) -> GeneratedTrainingWeek:
        """Génère toutes les séances de la semaine."""

        envelope = replace(
            envelope,
            session_slots=tuple(
                with_room_for_warmup(slot) for slot in envelope.session_slots
            ),
        )

        # Semaine raccourcie : une séance en moins plutôt qu'une sortie longue
        # écrasée par les durées minimales des autres.
        envelope = replace(
            envelope,
            session_slots=make_room_for_long_run(
                slots=envelope.session_slots,
                target_load=envelope.target_load or 0.0,
                reference_weekly_duration_minutes=envelope.target_duration_minutes,
                long_endurance_reference_minutes=(
                    envelope.long_endurance_reference_minutes
                ),
            ),
        )

        if (
            envelope.week_type is TrajectoryWeekType.LOADING
            and envelope.phase in (TrainingPhase.BUILD, TrainingPhase.SPECIFIC)
            and variant_preferences is not None
        ):
            envelope = replace(
                envelope,
                session_slots=lengthen_established_quality(
                    slots=envelope.session_slots,
                    recent_sessions=variant_preferences.recent_sessions,
                    reference_weekly_duration_minutes=envelope.target_duration_minutes,
                    long_endurance_reference_minutes=envelope.long_endurance_reference_minutes,
                ),
            )

        generated_sessions: list[
            GeneratedTrainingSession
        ] = []

        duration_allocations = (
            allocate_session_durations(
                slots=envelope.session_slots,
                target_load=(
                    envelope.target_load
                    or 0.0
                ),
                reference_weekly_duration_minutes=(
                    envelope.target_duration_minutes
                ),
                long_endurance_reference_minutes=(
                    envelope.long_endurance_reference_minutes
                ),
            )
        )

        duration_by_slot = {
            allocation.slot_id:
                allocation.duration_minutes
            for allocation
            in duration_allocations
        }

        # Le seuil 1 passe en dernier : c'est lui qui change de forme si une
        # séance clé de la semaine a déjà les mêmes répétitions.
        week_formats: frozenset[int] = (
            variant_preferences.week_formats
            if variant_preferences is not None
            else frozenset()
        )
        for slot in sorted(
            envelope.session_slots,
            key=lambda item: item.intent.primary_stimulus
            is TrainingStimulus.AEROBIC_ENDURANCE,
        ):
            session_date = _resolve_slot_date(
                week_start=envelope.week_start,
                week_end=envelope.week_end,
                day=slot.day,
            )

            request = SessionGenerationRequest(
                phase=envelope.phase,
                slot=slot,
                target_load=envelope.target_load,
                planned_duration_minutes=(
                    duration_by_slot[
                        slot.slot_id
                    ]
                ),
                phase_week_index=(
                    envelope.phase_week_index
                ),
                physiology=physiology,
                athlete_context=athlete_context,
                additional_context=(
                    additional_context
                ),
                target_elevation_gain_m=(
                    envelope.long_run_elevation_gain_m
                    if slot.intent.primary_stimulus
                    is TrainingStimulus.LONG_ENDURANCE
                    else getattr(envelope, "easy_run_elevation_gain_m", None)
                    if slot.intent.primary_stimulus
                    is TrainingStimulus.AEROBIC_EASY
                    else None
                ),
                course_terrain=(
                    course_terrain
                    if slot.intent.primary_stimulus
                    in _TERRAIN_STIMULI
                    or slot.intent.primary_stimulus
                    is TrainingStimulus.LONG_ENDURANCE
                    else None
                ),
                long_run_rehearsal=(
                    envelope.long_run_rehearsal
                    and slot.intent.primary_stimulus
                    is TrainingStimulus.LONG_ENDURANCE
                ),
                variant_preferences=replace(
                    variant_preferences if variant_preferences is not None else VariantPreferences(),
                    week_formats=week_formats,
                ),
                run_walk_week=getattr(envelope, "run_walk_week", None),
                race_pace_seconds_per_km=getattr(envelope, "race_pace_seconds_per_km", None),
                race_distance_km=getattr(envelope, "race_distance_km", None),
            )

            proposal = (
                self.session_generator
                .generate_session(
                    request=request,
                )
            )

            if proposal.work_structure is not None:
                week_formats |= work_seconds_of(
                    proposal.work_structure.intervals
                )

            generated_sessions.append(
                GeneratedTrainingSession(
                    slot_id=slot.slot_id,
                    date=session_date,
                    day=slot.day,
                    phase=envelope.phase,
                    proposal=proposal,
                    planning_importance=(
                        slot.intent.importance.value
                    ),
                    long_run_speed_kmh=(
                        variant_preferences.long_run_speed_kmh
                        if variant_preferences is not None
                        else None
                    ),
                    vma_kmh=(
                        physiology.vma.value
                        if (
                            physiology is not None
                            and physiology.vma.usable
                            and physiology.vma.value
                            is not None
                            and physiology.vma.value > 0
                        )
                        else None
                    ),
                )
            )

        generated_sessions.sort(
            key=lambda session: (
                session.date,
                session.slot_id,
            )
        )

        return GeneratedTrainingWeek(
            week_start=envelope.week_start,
            week_end=envelope.week_end,
            phase=envelope.phase,
            sessions=tuple(
                generated_sessions
            ),
            target_load=envelope.target_load,
            notes=envelope.notes,
        )


def _resolve_slot_date(
    *,
    week_start: date,
    week_end: date,
    day: Weekday,
) -> date:
    """Convertit un Weekday en date réelle dans l'enveloppe."""

    target_weekday = _weekday_index(
        day
    )

    offset = (
        target_weekday
        - week_start.weekday()
    ) % 7

    target_date = (
        week_start
        + timedelta(
            days=offset
        )
    )

    if (
        target_date < week_start
        or target_date > week_end
    ):
        raise WeeklyTrainingGenerationError(
            (
                "Le jour "
                f"'{day.value}' ne correspond à aucune "
                "date de l'enveloppe hebdomadaire."
            )
        )

    return target_date


def _weekday_index(
    day: Weekday,
) -> int:
    mapping = {
        Weekday.MONDAY: 0,
        Weekday.TUESDAY: 1,
        Weekday.WEDNESDAY: 2,
        Weekday.THURSDAY: 3,
        Weekday.FRIDAY: 4,
        Weekday.SATURDAY: 5,
        Weekday.SUNDAY: 6,
    }

    return mapping[
        day
    ]
