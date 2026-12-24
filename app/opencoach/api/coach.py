from datetime import date, timedelta
from opencoach.training.session_execution.readable import rewrite_stored_text
from opencoach.planning.weekly.variety_rotation import WEEKEND_SHOCK_DAYS_BEFORE_PEAK, is_long_trail
from uuid import UUID

from opencoach.database.repositories.sql_daily_checkin import (
    SqlDailyCheckInRepository,
)
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import (
    TrainingSession,
    Race as RaceModel,
    WeeklyTrainingPlan as WeeklyTrainingPlanModel,
)

from opencoach.database.session import get_db

from opencoach.database.repositories.sql_weekly_training_plan import (
    SqlWeeklyTrainingPlanRepository,
)
from opencoach.database.repositories.sql_weekly_debrief import (
    SqlWeeklyDebriefRepository,
)

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching import (
    CoachDecisionAssessment,
    CoachDecisionService,
    CoachDecisionServiceError,
    PlannedSessionUnavailableError,
)
from opencoach.coaching.generation.current_week import (
    current_week_start,
)

from opencoach.coaching.weekly_assessment import (
    CoachWeeklyAssessment,
)
from opencoach.coaching.weekly_assessment_service import (
    CoachWeeklyAssessmentService,
)
from opencoach.api.coaching.dependencies import (
    get_coach_decision_service,
    get_coach_weekly_assessment_service,
    get_weekly_planning_context_builder,
)
from opencoach.database.repositories import (
    ActivityRepositoryError,
    DailyContextRepositoryError,
    SqlWellnessRepository,
    TrainingSessionRepositoryError,
    WellnessRepositoryError,
)
from opencoach.readiness import (
    ReadinessAssessment,
    ReadinessDataUnavailableError,
)
from opencoach.recovery_assessment import (
    build_recovery_assessment,
    recovery_assessment_to_dict,
)
from opencoach.schemas.coach import (
    CoachDecisionResponse,
    CoachReadinessResponse,
    CoachReadinessSignalResponse,
    CoachRecentLoadAssessmentResponse,
    CoachRecentLoadResponse,
    CoachRecentLoadSignalResponse,
    CoachSessionDecisionResponse,
    CoachSessionResponse,
    CoachTodayResponse,
    CoachWeeklyAssessmentResponse,
    CoachWeeklyDebriefResponse,
    CoachWeeklyPlanResponse,
    CoachTrajectoryResponse,
    CoachTrajectoryRaceResponse,
    CoachTrajectoryWeekResponse,
)
from opencoach.planning.readiness.race_phase import resolve_race_phase
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.planning.readiness.race_readiness import (
    build_weekly_readiness_target,
)

from opencoach.coaching.generation.context import (
    WeeklyPlanningContextBuilder,
    WeeklyPlanningContextError,
)
from opencoach.coaching.replanning.preparation_horizon import (
    resolve_preparation_horizon,
)

from opencoach.planning.trajectory.service import (
    build_training_trajectory,
)

router = APIRouter(
    prefix="/api/coach",
    tags=["coach"],
)



@router.get(
    "/trajectory",
    response_model=CoachTrajectoryResponse | None,
)
def get_coach_trajectory(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    context_builder: WeeklyPlanningContextBuilder = Depends(
        get_weekly_planning_context_builder,
    ),
    db: Session = Depends(
        get_db,
    ),
) -> CoachTrajectoryResponse | None:
    """Retourne la progression continue jusqu'à la course principale."""

    today = date.today()

    current_week_start = (
        today
        - timedelta(
            days=today.weekday(),
        )
    )

    race = db.scalar(
        select(
            RaceModel
        )
        .where(
            RaceModel.athlete_profile_id
            == athlete_profile_id,
            RaceModel.date > today,
            RaceModel.priority == "primary",
            RaceModel.status == "planned",
        )
        .order_by(
            RaceModel.date.asc()
        )
        .limit(1)
    )

    if race is None:
        return None

    horizon = resolve_preparation_horizon(
        planning_date=today,
        target_race_date=race.date,
    )

    preparation_start = (
        horizon.preparation_week_start_date
    )

    # Le contexte courant fournit l'historique réel
    # et la baseline utilisés par le moteur.
    try:
        prepared = context_builder.build(
            athlete_profile_id=(
                athlete_profile_id
            ),
            planning_date=today,
            trajectory_start_date=(
                current_week_start
            ),
        )
    except WeeklyPlanningContextError:
        # Profil incomplet (aucun jour d'entraînement…) : pas de trajectoire,
        # le Plan invite déjà à compléter le profil. Jamais une erreur 500.
        return None

    planning_input = (
        prepared.planning_input
    )

    history_metrics = (
        planning_input
        .trajectory_history_metrics
    )

    # Semaine en cours déjà programmée : elle est affichée telle quelle et
    # le cycle charge / récupération repart d'elle, comme le fera la
    # clôture du dimanche.
    stored_week = db.scalar(
        select(WeeklyTrainingPlanModel).where(
            WeeklyTrainingPlanModel.athlete_profile_id == athlete_profile_id,
            WeeklyTrainingPlanModel.week_start == current_week_start,
        )
    )
    first_week_start = current_week_start
    loading_weeks = planning_input.loading_weeks_since_recovery
    if stored_week is not None and stored_week.week_type:
        first_week_start = current_week_start + timedelta(days=7)
        loading_weeks = (
            loading_weeks + 1 if stored_week.week_type == "loading" else 0
        )
    race_dates = planning_input.training_race_dates

    # --------------------------------------------------------
    # 1. Maintenance / développement général
    # --------------------------------------------------------

    maintenance_result = (
        build_training_trajectory(
            planning_date=first_week_start,
            target_race_date=None,
            history_metrics=(
                history_metrics
            ),
            loading_weeks_since_recovery=loading_weeks,
            race_dates=race_dates,
        )
    )

    maintenance_weeks = [
        week
        for week
        in maintenance_result.trajectory.weeks
        if week.week_start
        < preparation_start
    ]

    # --------------------------------------------------------
    # 2. Préparation spécifique course
    # --------------------------------------------------------

    race_result = (
        build_training_trajectory(
            # Préparation déjà commencée : on repart de la semaine en
            # cours, à sa vraie place dans les phases.
            planning_date=max(
                preparation_start,
                first_week_start,
            ),
            preparation_anchor_date=(
                planning_input.preparation_anchor_date
            ),
            loading_weeks_since_recovery=(
                _loading_tail(maintenance_weeks)
                if maintenance_weeks
                else loading_weeks
            ),
            race_dates=race_dates,
            target_race_date=(
                race.date
            ),
            target_distance_km=(
                race.distance_km
            ),
            target_elevation_gain_m=(
                race.elevation_gain_m
            ),
            history_metrics=(
                history_metrics
            ),
        )
    )

    race_weeks = list(
        race_result.trajectory.weeks
    )

    response_weeks: list[
        CoachTrajectoryWeekResponse
    ] = []

    if first_week_start != current_week_start:
        assert stored_week is not None
        response_weeks.append(
            CoachTrajectoryWeekResponse(
                week_start=stored_week.week_start,
                week_end=stored_week.week_end,
                mode=(
                    "race_preparation"
                    if current_week_start >= preparation_start
                    else "maintenance"
                ),
                phase=stored_week.phase,
                week_type=stored_week.week_type,
                phase_week_index=stored_week.phase_week_index,
                target_load=stored_week.target_load or 0.0,
                load_min=stored_week.load_min or 0.0,
                load_max=stored_week.load_max or 0.0,
                target_duration_minutes=stored_week.target_duration_minutes,
            )
        )

    for week in maintenance_weeks:
        response_weeks.append(
            CoachTrajectoryWeekResponse(
                week_start=(
                    week.week_start
                ),
                week_end=(
                    week.week_end
                ),
                mode="maintenance",
                phase=(
                    week.phase.value
                ),
                week_type=(
                    week.week_type.value
                ),
                phase_week_index=(
                    week.phase_week_index
                ),
                target_load=(
                    week.target_load
                ),
                load_min=(
                    week.load_min
                ),
                load_max=(
                    week.load_max
                ),
                target_duration_minutes=week.target_duration_minutes,
            )
        )

    for week in race_weeks:
        response_weeks.append(
            CoachTrajectoryWeekResponse(
                week_start=(
                    week.week_start
                ),
                week_end=(
                    week.week_end
                ),
                mode="race_preparation",
                phase=(
                    week.phase.value
                ),
                week_type=(
                    week.week_type.value
                ),
                phase_week_index=(
                    week.phase_week_index
                ),
                target_load=(
                    week.target_load
                ),
                load_min=(
                    week.load_min
                ),
                load_max=(
                    week.load_max
                ),
                target_duration_minutes=week.target_duration_minutes,
            )
        )

    return CoachTrajectoryResponse(
        target_race_name=(
            race.name
        ),
        target_race_date=(
            race.date
        ),
        preparation_start_date=(
            preparation_start
        ),
        weeks=_with_planned_long_runs(
            _with_race_readiness(
                response_weeks,
                planning_input=planning_input,
            ),
            db=db,
            athlete_profile_id=athlete_profile_id,
        ),
        races=[
            CoachTrajectoryRaceResponse(
                name=goal.name,
                date=goal.race_date,
                priority=(
                    "primary"
                    if goal.primary
                    else "training"
                ),
                distance_km=goal.distance_km,
                elevation_gain_m=goal.elevation_gain_m,
            )
            for goal in planning_input.race_readiness_goals
            if goal.race_date >= current_week_start
        ],
    )


def _loading_tail(weeks) -> int:
    """Semaines de charge enchaînées à la fin d'une liste de semaines."""

    count = 0
    for week in reversed(weeks):
        if week.week_type.value != "loading":
            break
        count += 1
    return count


def _with_race_readiness(
    weeks: list[CoachTrajectoryWeekResponse],
    *,
    planning_input,
) -> list[CoachTrajectoryWeekResponse]:
    """Ajoute à chaque semaine la course préparée et la sortie longue visée."""

    goals = planning_input.race_readiness_goals
    if not goals:
        return weeks

    ramp_start = (
        planning_input.readiness_reference_date
        or planning_input.trajectory_start_date
    )
    enriched: list[CoachTrajectoryWeekResponse] = []
    for week in weeks:
        readiness = build_weekly_readiness_target(
            week_start=week.week_start,
            ramp_start_week=ramp_start,
            goals=goals,
            capacity_long_run_minutes=(
                planning_input.long_run_capacity_minutes
                or planning_input.long_endurance_reference_minutes
            ),
            recovery_week=week.week_type != "loading",
        )
        if readiness.focus is None:
            enriched.append(week)
            continue
        # Course de préparation : mêmes phases avancées que le programme.
        race_phase = resolve_race_phase(
            week_start=week.week_start,
            planned_phase=TrainingPhase(week.phase),
            goals=goals,
            capacity_long_run_minutes=(
                planning_input.long_run_capacity_minutes
            ),
        )
        enriched.append(
            week.model_copy(
                update={
                    "phase": (
                        race_phase.phase.value
                        if race_phase is not None
                        else week.phase
                    ),
                    "phase_week_index": (
                        race_phase.week_index
                        if race_phase is not None
                        else week.phase_week_index
                    ),
                    "focus_race_name": readiness.focus.name,
                    "focus_race_date": readiness.focus.race_date,
                    "focus_race_primary": readiness.focus.primary,
                    "race_week": readiness.race_week,
                    # La semaine qui suit une course est toujours allégée.
                    "week_type": (
                        "taper"
                        if week.week_type == "loading"
                        and race_phase is not None
                        and race_phase.phase is TrainingPhase.TAPER
                        else "recovery"
                        if week.week_type == "loading"
                        and any(
                            0 < (week.week_start - goal.race_date).days <= 7
                            for goal in goals
                        )
                        else week.week_type
                    ),
                    "long_run_target_minutes": readiness.long_run_minutes,
                    "long_run_elevation_gain_m": (
                        readiness.long_run_elevation_gain_m
                    ),
                    "long_run_rehearsal": (
                        readiness.peak_week_start == week.week_start
                    ),
                    "weekend_shock": _weekend_shock_week(week, readiness),
                }
            )
        )
    return enriched


def _with_planned_long_runs(
    weeks: list[CoachTrajectoryWeekResponse],
    *,
    db: Session,
    athlete_profile_id: UUID,
) -> list[CoachTrajectoryWeekResponse]:
    """Semaines déjà créées : la sortie longue annoncée est celle du programme.

    La trajectoire n'est qu'une estimation pour les semaines suivantes.
    """

    if not weeks:
        return weeks
    planned: dict[date, TrainingSession] = {}
    for session in db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.type == "long_endurance",
            TrainingSession.status != "skipped",
            TrainingSession.date >= weeks[0].week_start,
            TrainingSession.date <= weeks[-1].week_end,
        )
    ):
        monday = session.date - timedelta(days=session.date.weekday())
        longest = planned.get(monday)
        if longest is None or session.duration_minutes > longest.duration_minutes:
            planned[monday] = session
    return [
        week.model_copy(
            update={
                "long_run_target_minutes": float(
                    planned[week.week_start].duration_minutes
                ),
                "long_run_elevation_gain_m": planned[
                    week.week_start
                ].elevation_gain_m,
            }
        )
        if week.week_start in planned and week.long_run_target_minutes is not None
        else week
        for week in weeks
    ]


def _weekend_shock_week(week: CoachTrajectoryWeekResponse, readiness) -> bool:
    """Mêmes règles que ``apply_weekend_shock`` : long trail, 2 et 4 semaines avant le pic."""

    focus = readiness.focus
    return bool(
        focus is not None
        and readiness.peak_week_start is not None
        and week.week_type == "loading"
        and week.phase in {"build", "specific"}
        and is_long_trail(distance_km=focus.distance_km, elevation_gain_m=focus.elevation_gain_m)
        and (readiness.peak_week_start - week.week_start).days in WEEKEND_SHOCK_DAYS_BEFORE_PEAK
    )


@router.get(
    "/weekly-plan",
    response_model=CoachWeeklyPlanResponse | None,
)
def get_weekly_plan(
    week_start: date,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    db: Session = Depends(
        get_db,
    ),
) -> CoachWeeklyPlanResponse | None:
    """Retourne le plan persistant de la semaine demandée."""

    plan = (
        SqlWeeklyTrainingPlanRepository(
            db
        ).get_plan_for_week(
            athlete_profile_id,
            week_start,
        )
    )

    if plan is None:
        return None

    return CoachWeeklyPlanResponse(
        week_start=plan.week_start,
        week_end=plan.week_end,
        phase=plan.phase,
        week_type=plan.week_type,
        phase_week_index=(
            plan.phase_week_index
        ),
    )


@router.get(
    "/today",
    response_model=CoachTodayResponse,
)
def get_today_coach_decision(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    service: CoachDecisionService = Depends(
        get_coach_decision_service,
    ),
    weekly_assessment_service: CoachWeeklyAssessmentService = Depends(
        get_coach_weekly_assessment_service,
    ),
    db: Session = Depends(
        get_db,
    ),
) -> CoachTodayResponse:
    try:
        reference_date = date.today()

        assessment = service.calculate(
            athlete_profile_id,
            reference_date,
        )

        weekly_assessment = (
            weekly_assessment_service.calculate(
                athlete_profile_id,
                reference_date,
            )
        )

        week_start = current_week_start(
            reference_date
        )

        weekly_plan = (
            SqlWeeklyTrainingPlanRepository(
                db
            ).get_plan_for_week(
                athlete_profile_id,
                week_start,
            )
        )

        debrief_repository = (
            SqlWeeklyDebriefRepository(
                db
            )
        )

        weekly_debrief = (
            debrief_repository.get_for_week(
                athlete_profile_id,
                week_start,
            )
        )

        if weekly_debrief is None:
            weekly_debrief = (
                debrief_repository.get_for_week(
                    athlete_profile_id,
                    week_start
                    - timedelta(days=7),
                )
            )

        recovery_wellness_days = SqlWellnessRepository(db).list_range(
            athlete_profile_id,
            reference_date - timedelta(days=29),
            reference_date,
        )
        from opencoach.wellness_aggregation import aggregate_wellness_days
        recovery_aggregation = aggregate_wellness_days(recovery_wellness_days)
        recovery_assessment = build_recovery_assessment(
            wellness_days=list(recovery_aggregation.days),
            target_date=reference_date,
            provider="opencoach",
            subjective_context=assessment.readiness.context,
        )
        recovery_payload = recovery_assessment_to_dict(recovery_assessment)
        recovery_payload["data_store"] = "OpenCoach"
        recovery_payload["metric_sources"] = recovery_aggregation.metric_sources
        recovery_payload["conflicting_metrics"] = recovery_aggregation.conflicts

    except PlannedSessionUnavailableError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except ReadinessDataUnavailableError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except CoachDecisionServiceError as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    except (
        ActivityRepositoryError,
        TrainingSessionRepositoryError,
        WellnessRepositoryError,
        DailyContextRepositoryError,
    ) as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de calculer "
                "la recommandation du coach."
            ),
        ) from exc

    response = _to_response(
        assessment,
        weekly_assessment,
        weekly_plan,
        weekly_debrief,
        recovery_payload,
    )
    response.briefing = list(
        _build_briefing(
            response,
            SqlDailyCheckInRepository(db).get_for_date(
                athlete_profile_id,
                reference_date,
            ),
            _coros_recovery(db, athlete_profile_id),
        )
    )
    return response


def _coros_recovery(db, athlete_profile_id):
    """Récupération COROS récente, ou ``None`` (absente, ancienne, erreur)."""
    from opencoach.coaching.daily_briefing import BriefingCorosRecovery
    from opencoach.services.device_status import recovery_status

    try:
        recovery = recovery_status(db, athlete_profile_id)
    except Exception:  # noqa: BLE001
        return None
    if (
        not recovery
        or recovery["stale"]
        or not isinstance(recovery["recovery_percent"], (int, float))
    ):
        return None
    return BriefingCorosRecovery(
        percent=round(recovery["recovery_percent"]),
        full_recovery_hours=recovery["full_recovery_hours"],
        source=recovery.get("source") or "COROS",
    )


def _build_briefing(
    response: CoachTodayResponse,
    checkin,
    coros_recovery=None,
) -> tuple[str, ...]:
    from opencoach.coaching.daily_briefing import (
        BriefingCheckIn,
        BriefingSession,
        BriefingSignal,
        build_daily_briefing,
    )

    return build_daily_briefing(
        signals=tuple(
            BriefingSignal(
                metric=signal.metric,
                level=signal.level,
                current=signal.current_value,
                reference=signal.reference_value,
            )
            for signal in response.readiness.signals
        ),
        data_age_days=response.readiness.data_age_days,
        sessions=tuple(
            BriefingSession(
                title=item.session.title,
                type=item.session.type,
                status=item.session.status,
                duration_minutes=item.session.duration_minutes,
                heart_rate_zone=item.session.heart_rate_zone,
                action=item.decision.action,
                reason=item.decision.reason,
            )
            for item in response.session_decisions
            if item.session is not None
        ),
        checkin=(
            BriefingCheckIn(
                energy_rating=checkin.energy_rating,
                pain_rating=checkin.pain_wellness_rating,
                illness=checkin.illness,
            )
            if checkin is not None
            else None
        ),
        coros_recovery=coros_recovery,
    )


def _to_response(
    assessment: CoachDecisionAssessment,
    weekly_assessment: CoachWeeklyAssessment,
    weekly_plan,
    weekly_debrief,
    recovery_payload: dict,
) -> CoachTodayResponse:
    readiness = assessment.readiness.readiness

    readiness_assessment = (
        assessment.readiness
    )

    recent_load = assessment.recent_load

    recent_load_assessment = (
        assessment.recent_load_assessment
    )

    data_warning = _build_data_warning(
        readiness_assessment
    )

    return CoachTodayResponse(
        date=assessment.date,

        session_decisions=[
            CoachSessionDecisionResponse(
                session=(
                    CoachSessionResponse(
                        id=item.session.id,
                        date=item.session.date,
                        type=item.session.type,
                        sport_type=(
                            item.session.sport_type
                        ),
                        title=item.session.title,
                        description=(
                            item.session.description
                        ),
                        duration_minutes=(
                            item.session.duration_minutes
                        ),
                        distance_km=(
                            item.session.distance_km
                        ),
                        elevation_gain_m=(
                            item.session.elevation_gain_m
                        ),
                        intensity=(
                            item.session.intensity
                        ),
                        heart_rate_zone=(
                            item.session.heart_rate_zone
                        ),
                        status=item.session.status,
                    )
                    if item.session is not None
                    else None
                ),
                decision=CoachDecisionResponse(
                    action=item.decision.action,
                    reason=item.decision.reason,
                ),
            )
            for item
            in assessment.session_decisions
        ],

        readiness=CoachReadinessResponse(
            score=readiness.score,
            level=readiness.level,
            warning_count=(
                readiness.warning_count
            ),
            critical_count=(
                readiness.critical_count
            ),
            training_constraints=list(
                readiness.training_constraints
            ),
            signals=[
                CoachReadinessSignalResponse(
                    metric=signal.metric,
                    level=signal.level,
                    reason=signal.reason,
                    current_value=(
                        signal.current_value
                    ),
                    reference_value=(
                        signal.reference_value
                    ),
                    note=signal.note,
                )
                for signal in readiness.signals
            ],
            source_date=(
                readiness_assessment.source_date
            ),
            data_age_days=(
                readiness_assessment.data_age_days
            ),
            data_status=(
                readiness_assessment.data_status
            ),
        ),


        recent_load=(
            CoachRecentLoadResponse(
                analyzed_days=(
                    recent_load.analyzed_days
                ),
                planned_load_total=(
                    recent_load.planned_load_total
                ),
                actual_load_total=(
                    recent_load.actual_load_total
                ),
                load_delta_total=(
                    recent_load.load_delta_total
                ),
                load_ratio=(
                    recent_load.load_ratio
                ),
                above_plan_days=(
                    recent_load.above_plan_days
                ),
                below_plan_days=(
                    recent_load.below_plan_days
                ),
                on_plan_days=(
                    recent_load.on_plan_days
                ),
                broken_rest_days=(
                    recent_load.broken_rest_days
                ),
                respected_rest_days=(
                    recent_load.respected_rest_days
                ),
                has_training_history=(
                    recent_load.has_training_history
                ),
            )
            if recent_load is not None
            else None
        ),

        recent_load_assessment=(
            CoachRecentLoadAssessmentResponse(
                has_warning=(
                    recent_load_assessment.has_warning
                ),
                has_critical=(
                    recent_load_assessment.has_critical
                ),
                has_overload=(
                    recent_load_assessment.has_overload
                ),
                has_broken_rest=(
                    recent_load_assessment.has_broken_rest
                ),
                signals=[
                    CoachRecentLoadSignalResponse(
                        kind=signal.kind,
                        level=signal.level,
                        reason=signal.reason,
                    )
                    for signal
                    in recent_load_assessment.signals
                ],
            )
            if recent_load_assessment is not None
            else None
        ),

        weekly_assessment=(
            CoachWeeklyAssessmentResponse(
                status=weekly_assessment.status,
                target_load=(
                    weekly_assessment.target_load
                ),
                actual_load_to_date=(
                    weekly_assessment.actual_load_to_date
                ),
                remaining_planned_load=(
                    weekly_assessment.remaining_planned_load
                ),
                projected_week_load=(
                    weekly_assessment.projected_week_load
                ),
                projected_gap=(
                    weekly_assessment.projected_gap
                ),
                projected_gap_percent=(
                    weekly_assessment.projected_gap_percent
                ),
                remaining_days=(
                    weekly_assessment.remaining_days
                ),
                remaining_sessions_count=(
                    weekly_assessment.remaining_sessions_count
                ),
                adaptation_opportunity=(
                    weekly_assessment.adaptation_opportunity
                ),
                adaptation_direction=(
                    weekly_assessment.adaptation_direction
                ),
                history_window_days=(
                    weekly_assessment.history_window_days
                ),
                history_confidence=(
                    weekly_assessment.history_confidence
                ),
                history_confidence_level=(
                    weekly_assessment
                    .history_confidence_level
                ),
                headline=(
                    weekly_assessment.headline
                ),
                analysis=rewrite_stored_text(
                    weekly_assessment.analysis
                ),
                instruction=(
                    weekly_assessment.instruction
                ),
            )
        ),

        weekly_debrief=(
            CoachWeeklyDebriefResponse(
                week_start=(
                    weekly_debrief
                    .facts.week_start
                ),
                week_end=(
                    weekly_debrief
                    .facts.week_end
                ),
                verdict=(
                    weekly_debrief
                    .debrief.verdict.value
                ),
                adaptation_direction=(
                    weekly_debrief
                    .debrief
                    .adaptation_direction
                    .value
                ),
                overall_score=(
                    weekly_debrief
                    .debrief.overall_score
                ),
                adherence_score=(
                    weekly_debrief
                    .debrief.adherence_score
                ),
                duration_score=(
                    weekly_debrief
                    .debrief.duration_score
                ),
                load_score=(
                    weekly_debrief
                    .debrief.load_score
                ),
                key_sessions_score=(
                    weekly_debrief
                    .debrief.key_sessions_score
                ),
                intensity_score=(
                    weekly_debrief
                    .debrief.intensity_score
                ),
                completion_ratio=(
                    weekly_debrief
                    .debrief.completion_ratio
                ),
                duration_ratio=(
                    weekly_debrief
                    .debrief.duration_ratio
                ),
                load_ratio=(
                    weekly_debrief
                    .debrief.load_ratio
                ),
                headline=(
                    weekly_debrief
                    .debrief.headline
                ),
                analysis=rewrite_stored_text(
                    weekly_debrief
                    .debrief.analysis
                ),
                strengths=list(
                    weekly_debrief
                    .debrief.strengths
                ),
                warnings=list(
                    weekly_debrief
                    .debrief.warnings
                ),
                planned_sessions=(
                    weekly_debrief
                    .facts.planned_sessions
                ),
                completed_sessions=(
                    weekly_debrief
                    .facts.completed_sessions
                ),
                skipped_sessions=(
                    weekly_debrief
                    .facts.skipped_sessions
                ),
                supplementary_sessions=(
                    weekly_debrief
                    .facts.supplementary_sessions
                ),
                compensated_sessions=(
                    weekly_debrief
                    .facts.compensated_sessions
                ),
                planned_duration_minutes=(
                    weekly_debrief
                    .facts.planned_duration_minutes
                ),
                actual_duration_minutes=(
                    weekly_debrief
                    .facts.actual_duration_minutes
                ),
                planned_load=(
                    weekly_debrief
                    .facts.planned_load
                ),
                actual_load=(
                    weekly_debrief
                    .facts.actual_load
                ),
            )
            if weekly_debrief is not None
            else None
        ),

        weekly_plan=(
            CoachWeeklyPlanResponse(
                week_start=weekly_plan.week_start,
                week_end=weekly_plan.week_end,
                phase=weekly_plan.phase,
                week_type=weekly_plan.week_type,
                phase_week_index=(
                    weekly_plan.phase_week_index
                ),
            )
            if weekly_plan is not None
            else None
        ),

        data_warning=data_warning,
        recovery=recovery_payload,
    )

def _build_data_warning(
    readiness_assessment: ReadinessAssessment,
) -> str | None:
    """Construit un avertissement sur la fraîcheur des données."""

    if readiness_assessment.data_status == "fresh":
        return None

    source_date = (
        readiness_assessment
        .source_date
        .strftime("%d/%m/%Y")
    )

    age_days = (
        readiness_assessment.data_age_days
    )

    if age_days == 1:
        age_label = "1 jour"
    else:
        age_label = f"{age_days} jours"

    return (
        "Les données de récupération du jour "
        "ne sont pas encore disponibles. "
        "La recommandation utilise les dernières "
        "données disponibles "
        f"({source_date}, il y a {age_label}) "
        "ainsi que l'historique d'entraînement "
        "enregistré dans OpenCoach."
    )
