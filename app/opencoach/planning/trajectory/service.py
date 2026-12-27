"""Services d'orchestration de la trajectoire OpenCoach.

Ce module relie :
- l'historique réel de l'athlète ;
- la baseline de charge ;
- la trajectoire multi-semaines ;
- la réconciliation prévu / réalisé ;
- l'analyse des dérives multi-semaines ;
- le réancrage éventuel de la trajectoire future ;
- l'adaptation hebdomadaire ;
- l'enveloppe destinée au moteur de génération des séances.

La trajectoire originale reste disponible pour l'audit.
Un réancrage ne réécrit jamais les semaines passées.

Il ne génère aucune séance concrète.
"""

from __future__ import annotations

from dataclasses import replace as _replace

from opencoach.training.load_monitoring import week_cap_minutes
from opencoach.planning.readiness.weekly_vertical import (
    easy_run_elevation,
    weekly_elevation_target,
)
from opencoach.planning.readiness.race_phase import resolve_race_phase
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
    build_weekly_readiness_target,
)
from opencoach.planning.weekly.trail_rotation import (
    apply_trail_rotation,
    is_trail_race,
)
from opencoach.planning.weekly.variety_rotation import (
    apply_sv1_rotation,
    add_strides,
    apply_weekend_shock,
    is_long_trail,
)
from opencoach.planning.weekly.race_week import (
    cap_long_run_slot,
    ensure_long_run_slot,
)
from opencoach.planning.trajectory.multi_week import (
    TrajectoryWeekType as _TrajectoryWeekType,
)
from opencoach.planning.stimulus.training import (
    TrainingModality as _TrainingModality,
    TrainingStimulus as _TrainingStimulus,
)
from opencoach.planning.weekly.schedule_types import Weekday as _Weekday
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase as _TrainingPhase,
)
from opencoach.planning.sessions.duration.allocator import (
    useful_week_minutes as _useful_week_minutes,
)
from opencoach.planning.stimulus.training import (
    StimulusLoadCategory as _StimulusLoadCategory,
    stimulus_load_category as _stimulus_load_category,
)

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.planning.trajectory.coaching import (
    CoachingTrajectoryInput,
    CoachingTrajectoryResult,
    build_coaching_trajectory,
)
from opencoach.planning.history.load_reconciliation import (
    ReconciliationTrend,
    analyze_reconciliation_history,
)
from opencoach.planning.trajectory.multi_week import (
    MultiWeekTrajectory,
    TrajectoryWeek,
)
from opencoach.planning.trajectory.multi_week_builder import (
    build_multi_week_trajectory,
)
from opencoach.planning.trajectory.general_development import (
    build_general_development_trajectory,
)
from opencoach.planning.trajectory.reanchoring import (
    reanchor_multi_week_trajectory,
)
from opencoach.planning.return_to_training.clearance import (
    ReturnToTrainingReadiness,
)
from opencoach.planning.history.metrics import (
    TrainingHistoryMetrics,
    resolve_weekly_duration_reference,
)
from opencoach.planning.physiology.training_load_baseline import (
    TrainingLoadBaseline,
    calculate_training_load_baseline,
)
from opencoach.planning.trajectory.adjustment import (
    LoadAdjustment,
    TrajectoryAdjustment,
)
from opencoach.planning.trajectory.event import (
    TrajectoryEvent,
)
from opencoach.planning.weekly.load_reconciliation import (
    WeeklyLoadReconciliation,
    reconcile_weekly_load,
)
from opencoach.planning.weekly.load_reconciliation_context import (
    ContextualWeeklyLoadReconciliation,
    LoadDeviationCause,
    contextualize_weekly_load_reconciliation,
)
from opencoach.planning.weekly.load_reconciliation_policy import (
    build_reconciliation_adjustment,
)
from opencoach.planning.weekly.schedule_types import (
    Weekday,
)
from opencoach.planning.knowledge.race_demand_profile import (
    build_race_demand_profile,
)
from opencoach.planning.weekly.volume_demand import (
    build_race_volume_demand,
)


@dataclass(frozen=True, slots=True)
class TrainingTrajectoryResult:
    """Résultat de construction de la trajectoire complète."""

    baseline: TrainingLoadBaseline

    trajectory: MultiWeekTrajectory


@dataclass(frozen=True, slots=True)
class CurrentWeekCoachingInput:
    """Entrée nécessaire à la génération du cadre hebdomadaire."""

    trajectory_start_date: date
    planning_date: date

    target_race_date: date | None
    target_distance_km: float | None
    target_elevation_gain_m: float | None

    trajectory_history_metrics: TrainingHistoryMetrics

    history_metrics: TrainingHistoryMetrics

    available_days: tuple[
        Weekday,
        ...
    ]

    target_session_count: int | None = None

    reference_weekly_duration_minutes: float | None = None

    long_endurance_reference_minutes: float | None = None
    # Plus longue sortie récente, sans l'effet d'un effort isolé : point de
    # départ de la progression vers les courses.
    long_run_capacity_minutes: float | None = None
    longest_run_30_days_minutes: float | None = None
    # Âge de l'athlète : 50 ans et plus = 72 h entre deux séances dures.
    athlete_age: int | None = None

    reconciliation_history: tuple[
        ContextualWeeklyLoadReconciliation,
        ...
    ] = ()

    previous_week_actual_load: float | None = None

    previous_week_deviation_cause: (
        LoadDeviationCause | None
    ) = None

    previous_week_athlete_imposed: bool = False

    previous_week_note: str | None = None

    events: tuple[
        TrajectoryEvent,
        ...
    ] = ()

    reserved_race_dates: tuple[
        date,
        ...
    ] = ()

    race_protection_dates: tuple[
        date,
        ...
    ] = ()

    race_recovery_dates: tuple[
        date,
        ...
    ] = ()

    additional_adjustments: tuple[
        TrajectoryAdjustment,
        ...
    ] = ()

    return_to_training_readiness: (
        ReturnToTrainingReadiness | None
    ) = None

    load_adjustment: LoadAdjustment = (
        LoadAdjustment.MAINTAIN
    )

    fatigue_requires_recovery: bool = False
    event_requires_recovery: bool = False
    phase_transition_requires_recovery: bool = False

    athlete_schedule_constrained: bool = False
    # Courses à préparer (objectif et préparation) : la sortie longue et
    # le volume progressent vers chacune d'elles.
    race_readiness_goals: tuple[
        RaceReadinessGoal,
        ...
    ] = ()
    # Date à laquelle la capacité de sortie longue est mesurée
    # (historique réel) : la progression se compte depuis cette semaine.
    readiness_reference_date: date | None = None
    # Plafond de volume demandé par l'athlète (semaine « réduite ») :
    # la semaine ne dépasse pas ce total, sortie longue comprise.
    weekly_duration_cap_minutes: float | None = None
    # Lundi où la préparation de la course a commencé (position stable dans
    # les phases) et semaines de charge enchaînées depuis la dernière
    # semaine allégée.
    preparation_anchor_date: date | None = None
    loading_weeks_since_recovery: int = 0
    # Courses de préparation : pas de semaine allégée planifiée juste avant.
    training_race_dates: tuple[date, ...] = ()
    # Objectif choisi sans course principale (planning/training_goal.py).
    training_goal: str | None = None
    training_goal_week: int | None = None

    def __post_init__(self) -> None:
        required_target_values = (
            self.target_race_date,
            self.target_distance_km,
        )

        has_target = any(
            value is not None
            for value in (
                *required_target_values,
                self.target_elevation_gain_m,
            )
        )

        complete_target = all(
            value is not None
            for value in required_target_values
        )

        if has_target and not complete_target:
            raise ValueError(
                "Une course cible doit fournir ensemble "
                "date et distance. Le dénivelé peut rester inconnu."
            )

        if (
            self.target_session_count is not None
            and self.target_session_count < 1
        ):
            raise ValueError(
                "Le nombre cible de séances "
                "doit être strictement positif."
            )


        if (
            self.reference_weekly_duration_minutes
            is not None
            and self.reference_weekly_duration_minutes <= 0
        ):
            raise ValueError(
                "La durée hebdomadaire de référence "
                "doit être strictement positive."
            )

        if (
            self.long_endurance_reference_minutes
            is not None
            and self.long_endurance_reference_minutes <= 0
        ):
            raise ValueError(
                "La durée de référence de sortie longue "
                "doit être strictement positive."
            )

        if self.planning_date < self.trajectory_start_date:
            raise ValueError(
                "La date de planification ne peut pas précéder "
                "le début de la trajectoire."
            )

        if (
            self.target_race_date is not None
            and self.target_race_date
            <= self.trajectory_start_date
        ):
            raise ValueError(
                "La course cible doit être postérieure "
                "au début de la trajectoire."
            )

        if (
            self.target_race_date is not None
            and self.planning_date
            >= self.target_race_date
        ):
            raise ValueError(
                "La date de planification doit précéder "
                "la course cible."
            )

        if (
            self.previous_week_actual_load is not None
            and self.previous_week_actual_load < 0
        ):
            raise ValueError(
                "La charge réalisée de la semaine précédente "
                "ne peut pas être négative."
            )


@dataclass(frozen=True, slots=True)
class CurrentWeekCoachingResult:
    """Résultat complet pour la semaine demandée."""

    baseline: TrainingLoadBaseline

    original_trajectory: MultiWeekTrajectory

    trajectory: MultiWeekTrajectory

    trajectory_week: TrajectoryWeek

    previous_trajectory_week: TrajectoryWeek | None

    reconciliation: WeeklyLoadReconciliation | None

    reconciliation_context: (
        ContextualWeeklyLoadReconciliation | None
    )

    reconciliation_adjustment: TrajectoryAdjustment | None

    reconciliation_trend: ReconciliationTrend

    coaching: CoachingTrajectoryResult


def build_training_trajectory(
    *,
    planning_date: date,
    target_race_date: date | None,
    history_metrics: TrainingHistoryMetrics,
    target_distance_km: float | None = None,
    target_elevation_gain_m: float | None = None,
    preparation_anchor_date: date | None = None,
    loading_weeks_since_recovery: int = 0,
    race_dates: tuple[date, ...] = (),
) -> TrainingTrajectoryResult:
    """Construit une trajectoire depuis l'historique réel."""

    baseline = calculate_training_load_baseline(
        history_metrics
    )

    baseline_duration_minutes = (
        resolve_weekly_duration_reference(
            history_metrics
        )
    )

    goal_duration_demand_minutes: float | None = None

    if target_distance_km is not None:
        race_profile = build_race_demand_profile(
            distance_km=target_distance_km,
            elevation_gain_m=target_elevation_gain_m,
        )

        volume_demand = build_race_volume_demand(
            race_profile=race_profile
        )

        goal_duration_demand_minutes = (
            volume_demand.specific_peak_duration_minutes
        )

    if target_race_date is None:
        trajectory = (
            build_general_development_trajectory(
                planning_date=planning_date,
                baseline_load=baseline.baseline_load,
                baseline_duration_minutes=(
                    baseline_duration_minutes
                ),
                loading_weeks_since_recovery=loading_weeks_since_recovery,
                race_dates=race_dates,
            )
        )

    else:
        trajectory = build_multi_week_trajectory(
            planning_date=planning_date,
            target_race_date=target_race_date,
            baseline_load=baseline.baseline_load,
            baseline_duration_minutes=(
                baseline_duration_minutes
            ),
            goal_duration_demand_minutes=(
                goal_duration_demand_minutes
            ),
            phase_anchor_date=preparation_anchor_date,
            loading_weeks_since_recovery=loading_weeks_since_recovery,
            race_dates=race_dates,
            target_distance_km=target_distance_km,
        )

    return TrainingTrajectoryResult(
        baseline=baseline,
        trajectory=trajectory,
    )


def build_current_week_coaching(
    *,
    input_data: CurrentWeekCoachingInput,
) -> CurrentWeekCoachingResult:
    """Construit automatiquement le cadre de la semaine demandée."""

    trajectory_result = build_training_trajectory(
        planning_date=input_data.trajectory_start_date,
        target_race_date=input_data.target_race_date,
        target_distance_km=(
            input_data.target_distance_km
        ),
        target_elevation_gain_m=(
            input_data.target_elevation_gain_m
        ),
        history_metrics=(
            input_data.trajectory_history_metrics
        ),
        preparation_anchor_date=input_data.preparation_anchor_date,
        loading_weeks_since_recovery=(
            input_data.loading_weeks_since_recovery
        ),
        race_dates=input_data.training_race_dates,
    )

    original_trajectory = (
        trajectory_result.trajectory
    )



    original_current_week = (
        original_trajectory.week_on(
            input_data.planning_date
        )
    )

    if original_current_week is None:
        raise ValueError(
            "Aucune semaine de trajectoire ne couvre "
            "la date de planification."
        )

    previous_trajectory_week = (
        original_trajectory.week_on(
            input_data.planning_date
            - timedelta(days=7)
        )
    )

    (
        reconciliation,
        reconciliation_context,
        reconciliation_adjustment,
    ) = _build_previous_week_reconciliation(
        previous_trajectory_week=previous_trajectory_week,
        actual_load=input_data.previous_week_actual_load,
        cause=input_data.previous_week_deviation_cause,
        athlete_imposed=(
            input_data.previous_week_athlete_imposed
        ),
        note=input_data.previous_week_note,
    )

    complete_history = (
        input_data.reconciliation_history
        + (
            ()
            if reconciliation_context is None
            else (
                reconciliation_context,
            )
        )
    )

    reconciliation_trend = (
        analyze_reconciliation_history(
            history=complete_history,
            current_reference_load=(
                original_current_week.progression_reference_before
            ),
        )
    )

    trajectory = original_trajectory



    if reconciliation_trend.reanchoring_applied:
        trajectory = reanchor_multi_week_trajectory(
            trajectory=original_trajectory,
            from_date=original_current_week.week_start,
            new_reference_load=(
                reconciliation_trend.recommended_reference_load
            ),
            previous_load=(
                input_data.previous_week_actual_load
                if input_data.previous_week_actual_load
                is not None
                else original_current_week.previous_load
            ),
        )

    trajectory_week = trajectory.week_on(
        input_data.planning_date
    )



    if trajectory_week is None:
        raise ValueError(
            "Aucune semaine effective ne couvre "
            "la date de planification."
        )

    reconciliation_adjustments = (
        ()
        if reconciliation_adjustment is None
        else (
            reconciliation_adjustment,
        )
    )

    additional_adjustments = (
        input_data.additional_adjustments
        + reconciliation_adjustments
    )

    coaching = build_coaching_trajectory(
        input_data=CoachingTrajectoryInput(
            planning_date=input_data.planning_date,
            target_race_date=input_data.target_race_date,
            target_distance_km=input_data.target_distance_km,
            target_elevation_gain_m=(
                input_data.target_elevation_gain_m
            ),
            previous_load=trajectory_week.previous_load,
            loading_weeks_since_recovery=0,
            available_days=input_data.available_days,
            target_session_count=(
                input_data.target_session_count
            ),
            reference_weekly_duration_minutes=(
                input_data.reference_weekly_duration_minutes
            ),
            long_endurance_reference_minutes=(
                input_data.long_endurance_reference_minutes
            ),
            trajectory_week=trajectory_week,
            events=input_data.events,
            reserved_race_dates=(
                input_data.reserved_race_dates
            ),
            race_protection_dates=(
                input_data.race_protection_dates
            ),
            race_recovery_dates=(
                input_data.race_recovery_dates
            ),
            additional_adjustments=(
                additional_adjustments
            ),
            return_to_training_readiness=(
                input_data.return_to_training_readiness
            ),
            load_adjustment=input_data.load_adjustment,
            fatigue_requires_recovery=(
                input_data.fatigue_requires_recovery
            ),
            event_requires_recovery=(
                input_data.event_requires_recovery
            ),
            phase_transition_requires_recovery=(
                input_data.phase_transition_requires_recovery
            ),
            athlete_schedule_constrained=(
                input_data.athlete_schedule_constrained
            ),
            training_goal=input_data.training_goal,
            training_goal_week=input_data.training_goal_week,
            race_phase=resolve_race_phase(
                week_start=trajectory_week.week_start,
                planned_phase=trajectory_week.phase,
                goals=input_data.race_readiness_goals,
                capacity_long_run_minutes=(
                    input_data.long_run_capacity_minutes
                ),
            ),
        )
    )

    coaching = _apply_race_readiness(
        coaching=coaching,
        input_data=input_data,
    )

    coaching = _alternate_specific_weeks(coaching, input_data=input_data)

    coaching = _apply_sv1_rotation(coaching)

    coaching = _add_strides(coaching)

    coaching = _protect_long_run_eve(
        coaching, available_days=input_data.available_days
    )

    coaching = _space_masters_hard_sessions(coaching, input_data=input_data)

    coaching = _ensure_useful_sessions(coaching)

    coaching = _apply_load_ramp_guard(
        coaching=coaching,
        chronic_weekly_minutes=(
            input_data.trajectory_history_metrics.last_28_days.duration_minutes
        ),
    )

    coaching = _apply_gentle_goal(coaching, input_data=input_data)

    coaching = _apply_weekly_duration_cap(
        coaching=coaching,
        cap_minutes=input_data.weekly_duration_cap_minutes,
    )

    coaching = _apply_run_spike_cap(
        coaching, longest_recent=input_data.longest_run_30_days_minutes,
    )

    return CurrentWeekCoachingResult(
        baseline=trajectory_result.baseline,
        original_trajectory=original_trajectory,
        trajectory=trajectory,
        trajectory_week=trajectory_week,
        previous_trajectory_week=(
            previous_trajectory_week
        ),
        reconciliation=reconciliation,
        reconciliation_context=(
            reconciliation_context
        ),
        reconciliation_adjustment=(
            reconciliation_adjustment
        ),
        reconciliation_trend=(
            reconciliation_trend
        ),
        coaching=coaching,
    )


def _build_previous_week_reconciliation(
    *,
    previous_trajectory_week: TrajectoryWeek | None,
    actual_load: float | None,
    cause: LoadDeviationCause | None,
    athlete_imposed: bool,
    note: str | None,
) -> tuple[
    WeeklyLoadReconciliation | None,
    ContextualWeeklyLoadReconciliation | None,
    TrajectoryAdjustment | None,
]:
    """Réconcilie la semaine précédente lorsqu'elle est disponible."""

    if (
        previous_trajectory_week is None
        or actual_load is None
    ):
        return (
            None,
            None,
            None,
        )

    reconciliation = reconcile_weekly_load(
        planned_load=previous_trajectory_week.target_load,
        actual_load=actual_load,
    )

    context = contextualize_weekly_load_reconciliation(
        reconciliation=reconciliation,
        cause=cause,
        athlete_imposed=athlete_imposed,
        note=note,
    )

    adjustment = build_reconciliation_adjustment(
        context
    )

    return (
        reconciliation,
        context,
        adjustment,
    )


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


# Part maximale de la sortie longue dans une semaine plafonnée.
_CAPPED_WEEK_LONG_RUN_SHARE = 0.45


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


def _apply_sv1_rotation(coaching):
    """Une semaine sur deux, un footing devient une séance au seuil 1."""

    envelope = coaching.envelope
    rotation = apply_sv1_rotation(
        week_start=envelope.week_start,
        phase=envelope.phase,
        slots=envelope.session_slots,
        light_week=envelope.week_type is not _TrajectoryWeekType.LOADING,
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


def _space_masters_hard_sessions(coaching, *, input_data):
    """50 ans et plus : 72 h entre deux séances dures, rien de dur autour de la sortie longue."""

    from opencoach.planning.weekly.masters_spacing import is_masters, space_hard_sessions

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


def _apply_gentle_goal(coaching, *, input_data):
    """Reprise, remise en forme, partir de zéro : volume réduit, marche-course.

    Seulement sans course principale. « Partir de zéro » garde trois sorties
    de course au plus (marche-course, réparties dans la semaine) et le renfo.
    """

    from opencoach.planning.sessions.run_walk import RUN_WALK_SESSIONS_PER_WEEK, RUN_WALK_WEEKS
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
