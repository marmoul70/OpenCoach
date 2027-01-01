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


from opencoach.planning.readiness.race_phase import resolve_race_phase
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
)

from dataclasses import dataclass, replace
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

from opencoach.planning.trajectory.volume_guards import (  # noqa: F401
    _CAPPED_WEEK_LONG_RUN_SHARE,
    _keep_most_useful_slots,
    _NOT_RUNS,
    _RUN_MODALITIES,
    RUN_SPIKE_SHARE,
    RUN_SPIKE_MIN_STEP_MINUTES,
    run_spike_cap_minutes,
    _apply_run_spike_cap,
    _apply_load_ramp_guard,
    _apply_weekly_duration_cap,
)
from opencoach.planning.trajectory.readiness_slots import (  # noqa: F401
    _LONG_RUN_TARGET_TOLERANCE,
    _apply_race_readiness,
    _race_pace_slots,
    _EASY_RUN_DEFAULT_MINUTES,
    _weekly_vertical,
    _HILL_STIMULI,
    _TAPER_EASY_MINUTES,
    _TAPER_QUALITY_MINUTES,
    _freshen_taper_slots,
    _RETURN_LONGEST_RUN_MINUTES,
    _RETURN_VOLUME_FACTOR,
    _limit_return_week,
)
from opencoach.planning.trajectory.week_variety import (  # noqa: F401
    _ALTERNATION_MAX_WEEKS,
    _INTENSITY_WEEK_LONG_RUN_FACTOR,
    _alternate_specific_weeks,
    _add_strides,
    _apply_running_focus,
    _apply_sv1_rotation,
    _BIG_LONG_RUN_MINUTES,
    _BIG_LONG_RUN_ELEVATION_M,
    _protect_long_run_eve,
    _limit_hard_sessions,
    _space_masters_hard_sessions,
    _ensure_useful_sessions,
    _apply_gentle_goal,
    _RUNNING_STIMULI,
    _spread_running_slots,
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
    # Profil sportif : rythme des semaines allégées et séances dures au plus
    # (planning/athlete/level.py).
    fatigue_tolerance: str | None = None
    maximum_hard_sessions: int | None = None
    # Priorité du bloc : le point faible à travailler (weekly/training_focus.py).
    training_focus: str | None = None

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
    fatigue_tolerance: str | None = None,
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
                fatigue_tolerance=fatigue_tolerance,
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
            fatigue_tolerance=fatigue_tolerance,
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
        fatigue_tolerance=input_data.fatigue_tolerance,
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

    coaching = _apply_running_focus(coaching, input_data=input_data)

    coaching = _limit_hard_sessions(
        coaching,
        maximum=input_data.maximum_hard_sessions,
        focus=input_data.training_focus,
    )

    coaching = _apply_sv1_rotation(coaching, focus=input_data.training_focus)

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

    if input_data.training_focus is not None:
        coaching = replace(
            coaching,
            envelope=replace(coaching.envelope, training_focus=input_data.training_focus),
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


