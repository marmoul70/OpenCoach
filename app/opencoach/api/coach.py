from datetime import date, timedelta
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
    CoachDecisionService,
    CoachDecisionServiceError,
    PlannedSessionUnavailableError,
)
from opencoach.coaching.generation.current_week import (
    current_week_start,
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
    SqlWellnessRepository,
    TrainingSessionRepositoryError,
    WellnessRepositoryError,
)
from opencoach.readiness import (
    ReadinessDataUnavailableError,
)
from opencoach.recovery_assessment import (
    build_recovery_assessment,
    recovery_assessment_to_dict,
)
from opencoach.schemas.coach import (
    CoachTodayResponse,
    CoachWeeklyPlanResponse,
    CoachTrajectoryResponse,
    CoachTrajectoryRaceResponse,
    CoachTrajectoryWeekResponse,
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

from opencoach.api.coach_trajectory_parts import (  # noqa: F401
    _loading_tail,
    _with_race_readiness,
    _with_planned_long_runs,
    _weekend_shock_week,
)
from opencoach.api.coach_today_response import (  # noqa: F401
    _coros_recovery,
    _recovery_minimum,
    _build_briefing,
    _to_response,
    _build_data_warning,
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
            fatigue_tolerance=planning_input.fatigue_tolerance,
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
            fatigue_tolerance=planning_input.fatigue_tolerance,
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
            _recovery_minimum(db, athlete_profile_id),
        )
    )
    return response


