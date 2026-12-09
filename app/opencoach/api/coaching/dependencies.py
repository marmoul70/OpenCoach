"""Dépendances FastAPI du moteur de coaching hebdomadaire.

Ce module constitue la composition root de la génération
hebdomadaire.

Il assemble les repositories et services techniques mais ne contient
aucune règle métier d'entraînement.
"""

from __future__ import annotations

from functools import partial
from uuid import UUID

from opencoach.services.course_terrain import load_course_terrain
from opencoach.services.session_preferences import load_variant_preferences
from opencoach.services.return_to_training import load_engine_snapshot
from opencoach.database.repositories.sql_physiological_test_proposal import (
    SqlPhysiologicalTestProposalRepository,
)

from opencoach.physiology.testing import (
    ApplyPhysiologicalTestDecisionService,
)

from opencoach.physiology.testing.automatic_proposal import (
    AutomaticPhysiologicalTestProposalService,
)

from fastapi import Depends
from sqlalchemy.orm import Session

from opencoach.database.repositories.sql_daily_checkin import (
    SqlDailyCheckInRepository,
)
from opencoach.database.repositories.sql_daily_adaptation import (
    SqlDailyAdaptationRepository,
)


from opencoach.api.readiness import (
    get_readiness_service,
)
from opencoach.api.training_stats import (
    get_training_stats_service,
)
from opencoach.coaching.weekly_assessment_service import (
    CoachWeeklyAssessmentService,
)
from opencoach.coaching import CoachDecisionService

from opencoach.coaching.generation import (
    AthleteWeeklyTrainingGenerationService,
    CurrentWeekPlanningService,
    GenerateAndPersistTrainingWeekService,
    GeneratePlannedTrainingWeekService,
    WeeklyPlanningContextBuilder,
    WeeklyTrainingGenerationService,
    WeeklyTrainingPersistenceService,
)
from opencoach.coaching.daily_session_rescheduling_service import (
    DailySessionReschedulingService,
)
from opencoach.coaching.daily_session_rescheduling_application import (
    DailySessionReschedulingApplicationService,
)
from opencoach.coaching.daily_session_replanning_service import (
    DailySessionReplanningService,
)
from opencoach.coaching.daily_session_replanning_application import (
    DailySessionReplanningApplicationService,
)

from opencoach.database.repositories import (
    SqlActivityRepository,
    SqlAthleteConstraintRepository,
    SqlPhysiologicalMeasurementRepository,
    SqlProfileRepository,
    SqlRaceRepository,
    SqlTrainingSessionRepository,
    SqlWeeklyTrainingPlanRepository,
)
from opencoach.database.session import (
    get_db,
)

from opencoach.authentication import (
    get_current_user_id,
)
from opencoach.planning.history.service import (
    TrainingHistorySnapshotService,
)
from opencoach.planning.physiology.snapshot_service import (
    PhysiologicalCalibrationSnapshotService,
)
from opencoach.planning.service import (
    PlanningContextService,
)
from opencoach.planning.sessions.generators import (
    DeterministicSessionGenerator,
)
from opencoach.readiness import (
    ReadinessService,
)
from opencoach.services import (
    ProfileService,
)
from opencoach.training import (
    DailyTrainingLoadService,
    RecentTrainingLoadService,
    TrainingLoadComparisonService,
    TrainingStatsService,
    WeeklyLoadProjectionService,
)



def _build_recent_training_load_service(
    training_stats_service: TrainingStatsService,
) -> RecentTrainingLoadService:
    """Assemble une seule fois la capacité de charge depuis les repositories canoniques."""
    daily_training_load_service = DailyTrainingLoadService(
        training_stats_service.activity_repository,
        training_stats_service.training_session_repository,
    )
    load_comparison_service = TrainingLoadComparisonService(
        training_stats_service.training_session_repository,
        daily_training_load_service,
    )
    return RecentTrainingLoadService(
        load_comparison_service,
        training_stats_service=training_stats_service,
    )


def get_recent_training_load_service(
    training_stats_service: TrainingStatsService = Depends(get_training_stats_service),
) -> RecentTrainingLoadService:
    """Dépendance FastAPI partagée pour les analyses de charge."""
    return _build_recent_training_load_service(training_stats_service)


def build_coach_decision_service(
    training_stats_service: TrainingStatsService,
    readiness_service: ReadinessService,
    recent_load_service: RecentTrainingLoadService,
    *,
    planned_training_service=None,
) -> CoachDecisionService:
    """Assemble le moteur de décision existant depuis les capacités Coach partagées."""
    return CoachDecisionService(
        training_stats_service.training_session_repository,
        readiness_service,
        recent_load_service=recent_load_service,
        planned_training_service=planned_training_service,
    )


def get_coach_decision_service(
    db: Session = Depends(get_db),
    readiness_service: ReadinessService = Depends(get_readiness_service),
) -> CoachDecisionService:
    """Construit la décision quotidienne à partir des services Coach canoniques."""
    training_stats_service = get_training_stats_service(db)
    recent_load_service = _build_recent_training_load_service(training_stats_service)
    return build_coach_decision_service(
        training_stats_service,
        readiness_service,
        recent_load_service,
    )


def get_planning_context_service(
    user_id: UUID = Depends(
        get_current_user_id
    ),
    db: Session = Depends(
        get_db
    ),
    readiness_service: ReadinessService = Depends(
        get_readiness_service
    ),
    training_stats_service: TrainingStatsService = Depends(
        get_training_stats_service
    ),
    recent_load_service: RecentTrainingLoadService = Depends(
        get_recent_training_load_service
    ),
) -> PlanningContextService:
    """Construit le service de contexte consolidé du planning."""

    profile_repository = SqlProfileRepository(
        db,
        user_id,
    )

    return PlanningContextService(
        profile_service=ProfileService(
            profile_repository
        ),
        race_repository=SqlRaceRepository(
            db
        ),
        readiness_service=(
            readiness_service
        ),
        recent_load_service=(
            recent_load_service
        ),
        training_stats_service=(
            training_stats_service
        ),
        constraint_repository=(
            SqlAthleteConstraintRepository(
                db
            )
        ),
        weekly_plan_repository=SqlWeeklyTrainingPlanRepository(db),
    )


def get_training_history_snapshot_service(
    db: Session = Depends(
        get_db
    ),
    training_stats_service: TrainingStatsService = Depends(
        get_training_stats_service
    ),
) -> TrainingHistorySnapshotService:
    """Construit le service d'historique multi-fenêtres."""

    return TrainingHistorySnapshotService(
        training_stats_service=(
            training_stats_service
        ),
        activity_repository=(
            SqlActivityRepository(
                db
            )
        ),
        race_repository=(
            SqlRaceRepository(
                db
            )
        ),
    )


def get_weekly_planning_context_builder(
    planning_context_service: PlanningContextService = Depends(
        get_planning_context_service
    ),
    history_service: TrainingHistorySnapshotService = Depends(
        get_training_history_snapshot_service
    ),
    db: Session = Depends(
        get_db
    ),
) -> WeeklyPlanningContextBuilder:
    """Construit l'adaptateur vers le moteur hebdomadaire."""

    return WeeklyPlanningContextBuilder(
        planning_context_service=(
            planning_context_service
        ),
        history_service=(
            history_service
        ),
        weekly_plan_repository=(
            SqlWeeklyTrainingPlanRepository(db)
        ),
        return_progress_provider=partial(
            load_engine_snapshot,
            db,
        ),
    )


def get_physiological_snapshot_service(
    db: Session = Depends(
        get_db
    ),
) -> PhysiologicalCalibrationSnapshotService:
    """Construit le service de calibration physiologique."""

    return PhysiologicalCalibrationSnapshotService(
        measurement_repository=(
            SqlPhysiologicalMeasurementRepository(
                db
            )
        )
    )


def get_training_session_repository(
    db: Session = Depends(
        get_db
    ),
) -> SqlTrainingSessionRepository:
    """Construit le repository SQL des séances."""

    return SqlTrainingSessionRepository(
        db
    )


def get_weekly_training_generation_service(
) -> WeeklyTrainingGenerationService:
    """Construit le générateur déterministe de semaine."""

    return WeeklyTrainingGenerationService(
        session_generator=(
            DeterministicSessionGenerator()
        )
    )


def get_athlete_weekly_training_generation_service(
    user_id: UUID = Depends(
        get_current_user_id
    ),
    db: Session = Depends(
        get_db
    ),
    physiology_service: PhysiologicalCalibrationSnapshotService = Depends(
        get_physiological_snapshot_service
    ),
    generation_service: WeeklyTrainingGenerationService = Depends(
        get_weekly_training_generation_service
    ),
) -> AthleteWeeklyTrainingGenerationService:
    """Construit la génération personnalisée d'un athlète."""

    return AthleteWeeklyTrainingGenerationService(
        profile_repository=(
            SqlProfileRepository(
                db,
                user_id,
            )
        ),
        physiology_service=(
            physiology_service
        ),
        generation_service=(
            generation_service
        ),
        course_terrain_provider=lambda athlete_profile_id, reference_date: (
            load_course_terrain(
                db,
                athlete_profile_id=athlete_profile_id,
                reference_date=reference_date,
            )
        ),
        variant_preferences_provider=lambda athlete_profile_id: (
            load_variant_preferences(db, athlete_profile_id)
        ),
    )


def get_weekly_training_persistence_service(
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
) -> WeeklyTrainingPersistenceService:
    """Construit la persistance d'une semaine générée."""

    return WeeklyTrainingPersistenceService(
        repository=repository,
        weekly_plan_repository=(
            SqlWeeklyTrainingPlanRepository(
                repository.session
            )
        ),
    )


def get_generate_and_persist_training_week_service(
    generation_service: AthleteWeeklyTrainingGenerationService = Depends(
        get_athlete_weekly_training_generation_service
    ),
    persistence_service: WeeklyTrainingPersistenceService = Depends(
        get_weekly_training_persistence_service
    ),
) -> GenerateAndPersistTrainingWeekService:
    """Construit le use case génération + persistance."""

    return GenerateAndPersistTrainingWeekService(
        generation_service=(
            generation_service
        ),
        persistence_service=(
            persistence_service
        ),
    )


def get_automatic_physiological_test_proposal_service(
    db: Session = Depends(
        get_db
    ),
) -> AutomaticPhysiologicalTestProposalService:
    """Construit la proposition automatique de test physiologique."""

    return AutomaticPhysiologicalTestProposalService(
        measurement_repository=(
            SqlPhysiologicalMeasurementRepository(
                db
            )
        ),
        proposal_repository=(
            SqlPhysiologicalTestProposalRepository(
                db
            )
        ),
        training_session_repository=(
            SqlTrainingSessionRepository(
                db
            )
        ),
    )


def get_generate_planned_training_week_service(
    generation_service: GenerateAndPersistTrainingWeekService = Depends(
        get_generate_and_persist_training_week_service
    ),
    physiological_test_service: AutomaticPhysiologicalTestProposalService = Depends(
        get_automatic_physiological_test_proposal_service
    ),
) -> GeneratePlannedTrainingWeekService:
    """Construit le pipeline complet du coach hebdomadaire."""

    return GeneratePlannedTrainingWeekService(
        generation_service=(
            generation_service
        ),
        physiological_test_service=(
            physiological_test_service
        ),
    )

def get_current_week_planning_service(
    context_builder: WeeklyPlanningContextBuilder = Depends(
        get_weekly_planning_context_builder
    ),
    generation_service: GeneratePlannedTrainingWeekService = Depends(
        get_generate_planned_training_week_service
    ),
) -> CurrentWeekPlanningService:
    """Construit le service de refresh de la semaine courante."""

    return CurrentWeekPlanningService(
        context_builder=context_builder,
        generation_service=generation_service,
    )


def build_weekly_planning_services_for_user(
    *,
    db: Session,
    user_id: UUID,
) -> tuple[
    WeeklyPlanningContextBuilder,
    GeneratePlannedTrainingWeekService,
]:
    """Assemble le pipeline hebdomadaire hors requête HTTP authentifiée.

    Utilisé notamment après restauration d'une sauvegarde, lorsque
    le profil restauré doit être planifié automatiquement.
    """
    training_stats_service = get_training_stats_service(db)
    readiness_service = get_readiness_service(db)
    recent_load_service = _build_recent_training_load_service(
        training_stats_service
    )
    planning_context_service = get_planning_context_service(
        user_id=user_id,
        db=db,
        readiness_service=readiness_service,
        training_stats_service=training_stats_service,
        recent_load_service=recent_load_service,
    )
    history_service = get_training_history_snapshot_service(
        db=db,
        training_stats_service=training_stats_service,
    )
    context_builder = get_weekly_planning_context_builder(
        planning_context_service=planning_context_service,
        history_service=history_service,
        db=db,
    )

    physiology_service = get_physiological_snapshot_service(db)
    weekly_generation_service = get_weekly_training_generation_service()
    athlete_generation_service = get_athlete_weekly_training_generation_service(
        user_id=user_id,
        db=db,
        physiology_service=physiology_service,
        generation_service=weekly_generation_service,
    )
    training_repository = get_training_session_repository(db)
    persistence_service = get_weekly_training_persistence_service(
        repository=training_repository
    )
    generation_and_persistence = get_generate_and_persist_training_week_service(
        generation_service=athlete_generation_service,
        persistence_service=persistence_service,
    )
    physiological_test_service = get_automatic_physiological_test_proposal_service(db)
    planned_generation_service = get_generate_planned_training_week_service(
        generation_service=generation_and_persistence,
        physiological_test_service=physiological_test_service,
    )
    return context_builder, planned_generation_service


def get_athlete_constraint_planning_service(
    db: Session = Depends(
        get_db
    ),
    current_week_planning_service: CurrentWeekPlanningService = Depends(
        get_current_week_planning_service
    ),
):
    """Construit le use case contraintes athlète + refresh du coach."""

    from opencoach.coaching.constraint_planning import (
        AthleteConstraintPlanningService,
    )

    return AthleteConstraintPlanningService(
        repository=(
            SqlAthleteConstraintRepository(
                db
            )
        ),
        current_week_planning_service=(
            current_week_planning_service
        ),
    )

def get_daily_checkin_repository(
    db: Session = Depends(
        get_db
    ),
) -> SqlDailyCheckInRepository:
    """Construit le repository SQL des check-ins quotidiens."""

    return SqlDailyCheckInRepository(
        db
    )


def get_daily_adaptation_repository(
    db: Session = Depends(
        get_db
    ),
) -> SqlDailyAdaptationRepository:
    """Construit le repository SQL des propositions quotidiennes."""

    return SqlDailyAdaptationRepository(
        db
    )


def get_daily_session_rescheduling_service(
    db: Session = Depends(
        get_db
    ),
) -> DailySessionReschedulingService:
    """Construit le service de proposition de report quotidien."""

    return DailySessionReschedulingService(
        training_session_repository=(
            SqlTrainingSessionRepository(
                db
            )
        ),
        athlete_constraint_repository=(
            SqlAthleteConstraintRepository(
                db
            )
        ),
    )


def _build_daily_intervals_workout_sync_service(
    *,
    db: Session,
    training_session_repository: SqlTrainingSessionRepository,
):
    """Construit la synchronisation Intervals des décisions daily."""

    from opencoach.database.repositories import (
        SqlIntegrationConnectionRepository,
    )
    from opencoach.security import SecretCipher
    from opencoach.services.integration_connection import (
        IntegrationConnectionService,
    )
    from opencoach.services.intervals_workout_sync import (
        IntervalsWorkoutSyncService,
    )

    integration_connection_repository = (
        SqlIntegrationConnectionRepository(
            db
        )
    )

    integration_connection_service = (
        IntegrationConnectionService(
            repository=(
                integration_connection_repository
            ),
            cipher=SecretCipher.from_env(),
        )
    )

    return IntervalsWorkoutSyncService(
        repository=(
            training_session_repository
        ),
        connection_service=(
            integration_connection_service
        ),
    )


def get_daily_session_rescheduling_application_service(
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
    rescheduling_service: DailySessionReschedulingService = Depends(
        get_daily_session_rescheduling_service
    ),
    db: Session = Depends(
        get_db
    ),
) -> DailySessionReschedulingApplicationService:
    """Construit l'application explicite d'un report quotidien."""

    return DailySessionReschedulingApplicationService(
        training_session_repository=(
            training_session_repository
        ),
        rescheduling_service=(
            rescheduling_service
        ),
        workout_sync_service=(
            _build_daily_intervals_workout_sync_service(
                db=db,
                training_session_repository=(
                    training_session_repository
                ),
            )
        ),
    )


def get_daily_session_replanning_service(
    db: Session = Depends(
        get_db
    ),
) -> DailySessionReplanningService:
    """Construit le moteur de replanification quotidienne multi-options."""

    return DailySessionReplanningService(
        training_session_repository=(
            SqlTrainingSessionRepository(
                db
            )
        ),
        athlete_constraint_repository=(
            SqlAthleteConstraintRepository(
                db
            )
        ),
    )


def get_daily_session_replanning_application_service(
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
    replanning_service: DailySessionReplanningService = Depends(
        get_daily_session_replanning_service
    ),
    db: Session = Depends(
        get_db
    ),
) -> DailySessionReplanningApplicationService:
    """Construit l'application d'un choix de replanification."""

    return DailySessionReplanningApplicationService(
        training_session_repository=(
            training_session_repository
        ),
        replanning_service=(
            replanning_service
        ),
        workout_sync_service=(
            _build_daily_intervals_workout_sync_service(
                db=db,
                training_session_repository=(
                    training_session_repository
                ),
            )
        ),
    )


# ---------------------------------------------------------------------------
# Coach — projection et évaluation hebdomadaires
# ---------------------------------------------------------------------------


def get_weekly_load_projection_service(
    db: Session = Depends(get_db),
) -> WeeklyLoadProjectionService:
    """Construit le service de projection de la semaine courante."""

    training_repository = (
        SqlTrainingSessionRepository(
            db
        )
    )

    activity_repository = (
        SqlActivityRepository(
            db
        )
    )

    weekly_plan_repository = (
        SqlWeeklyTrainingPlanRepository(
            db
        )
    )

    daily_training_load_service = (
        DailyTrainingLoadService(
            activity_repository,
            training_repository,
        )
    )

    return WeeklyLoadProjectionService(
        training_session_repository=(
            training_repository
        ),
        daily_training_load_service=(
            daily_training_load_service
        ),
        weekly_training_plan_repository=(
            weekly_plan_repository
        ),
    )


def get_coach_weekly_assessment_service(
    weekly_load_projection_service: WeeklyLoadProjectionService = Depends(
        get_weekly_load_projection_service
    ),
    training_history_service: TrainingHistorySnapshotService = Depends(
        get_training_history_snapshot_service
    ),
) -> CoachWeeklyAssessmentService:
    """Construit l'évaluation hebdomadaire exposée par le Coach."""

    return CoachWeeklyAssessmentService(
        weekly_load_projection_service=(
            weekly_load_projection_service
        ),
        training_history_service=(
            training_history_service
        ),
    )


# ---------------------------------------------------------------------------
# Coach — tests physiologiques
# ---------------------------------------------------------------------------


def get_physiological_test_proposal_repository(
    db: Session = Depends(
        get_db
    ),
) -> SqlPhysiologicalTestProposalRepository:
    """Construit le repository SQL des propositions de tests."""

    return SqlPhysiologicalTestProposalRepository(
        db
    )


def get_physiological_test_application_service(
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
) -> ApplyPhysiologicalTestDecisionService:
    """Construit l'application d'une décision de test."""

    return ApplyPhysiologicalTestDecisionService(
        training_session_repository=(
            training_session_repository
        ),
    )


def build_weekly_debrief_application_service(
    db: Session,
    planning_context_factory=None,
    planning_service_factory=None,
):
    """Construit le pipeline production complet du débrief hebdomadaire."""

    from sqlalchemy import select

    from opencoach.coaching.weekly_debrief_application import (
        WeeklyDebriefApplicationService,
    )
    from opencoach.coaching.weekly_debrief_orchestrator import (
        WeeklyDebriefOrchestrator,
    )
    from opencoach.coaching.weekly_debrief_planning_application import (
        WeeklyDebriefPlanningApplicationService,
    )
    from opencoach.coaching.weekly_debrief_planning_context import (
        DefaultWeeklyDebriefPlanningContextResolver,
    )
    from opencoach.coaching.weekly_debrief_sql_runtime import (
        SqlWeeklyDebriefRuntime,
    )
    from opencoach.database.repositories import (
        SqlIntegrationConnectionRepository,
    )
    from opencoach.security import SecretCipher
    from opencoach.services.integration_connection import (
        IntegrationConnectionService,
    )
    from opencoach.services.intervals_workout_sync import (
        IntervalsWorkoutSyncService,
    )
    from opencoach.database.models import (
        AthleteProfile as AthleteProfileModel,
    )

    readiness_service = get_readiness_service(
        db=db,
    )

    training_stats_service = (
        get_training_stats_service(
            db=db,
        )
    )

    history_service = (
        get_training_history_snapshot_service(
            db=db,
            training_stats_service=(
                training_stats_service
            ),
        )
    )

    physiological_snapshot_service = (
        get_physiological_snapshot_service(
            db=db,
        )
    )

    weekly_generation_service = (
        get_weekly_training_generation_service()
    )

    training_session_repository = (
        get_training_session_repository(
            db=db,
        )
    )

    persistence_service = (
        get_weekly_training_persistence_service(
            repository=(
                training_session_repository
            ),
        )
    )

    physiological_test_service = (
        get_automatic_physiological_test_proposal_service(
            db=db,
        )
    )

    def resolve_owner_user_id(
        athlete_profile_id: UUID,
    ) -> UUID:
        user_id = db.scalar(
            select(
                AthleteProfileModel.user_id
            ).where(
                AthleteProfileModel.id
                == athlete_profile_id
            )
        )

        if user_id is None:
            raise LookupError(
                "Profil athlète introuvable pour "
                "la composition du débrief hebdomadaire : "
                f"{athlete_profile_id}"
            )

        return user_id

    if planning_context_factory is None:

        def planning_context_factory(
            athlete_profile_id: UUID,
        ):
            user_id = resolve_owner_user_id(
                athlete_profile_id
            )

            planning_context_service = (
                get_planning_context_service(
                    user_id=user_id,
                    db=db,
                    readiness_service=(
                        readiness_service
                    ),
                    training_stats_service=(
                        training_stats_service
                    ),
                    # Hors FastAPI, aucun Depends n'est résolu : chaque
                    # service doit être fourni explicitement.
                    recent_load_service=(
                        _build_recent_training_load_service(
                            training_stats_service
                        )
                    ),
                )
            )

            planning_context_builder = (
                get_weekly_planning_context_builder(
                    planning_context_service=(
                        planning_context_service
                    ),
                    history_service=(
                        history_service
                    ),
                    db=db,
                )
            )

            return (
                DefaultWeeklyDebriefPlanningContextResolver(
                    context_builder=(
                        planning_context_builder
                    ),
                )
            )

    if planning_service_factory is None:

        def planning_service_factory(
            athlete_profile_id: UUID,
        ):
            user_id = resolve_owner_user_id(
                athlete_profile_id
            )

            athlete_generation_service = (
                get_athlete_weekly_training_generation_service(
                    user_id=user_id,
                    db=db,
                    physiology_service=(
                        physiological_snapshot_service
                    ),
                    generation_service=(
                        weekly_generation_service
                    ),
                )
            )

            generation_and_persistence_service = (
                get_generate_and_persist_training_week_service(
                    generation_service=(
                        athlete_generation_service
                    ),
                    persistence_service=(
                        persistence_service
                    ),
                )
            )

            return (
                get_generate_planned_training_week_service(
                    generation_service=(
                        generation_and_persistence_service
                    ),
                    physiological_test_service=(
                        physiological_test_service
                    ),
                )
            )

    runtime = SqlWeeklyDebriefRuntime(
        db
    )

    integration_connection_repository = (
        SqlIntegrationConnectionRepository(
            db
        )
    )

    integration_connection_service = (
        IntegrationConnectionService(
            repository=(
                integration_connection_repository
            ),
            cipher=SecretCipher.from_env(),
        )
    )

    workout_sync_service = (
        IntervalsWorkoutSyncService(
            repository=(
                training_session_repository
            ),
            connection_service=(
                integration_connection_service
            ),
        )
    )

    planning_application_service = (
        WeeklyDebriefPlanningApplicationService(
            debrief_repository=(
                runtime.weekly_debriefs
            ),
            planning_service_factory=(
                planning_service_factory
            ),
            workout_sync_service=(
                workout_sync_service
            ),
        )
    )

    orchestrator = WeeklyDebriefOrchestrator(
        closure_service=(
            runtime.build_closure_service()
        ),
        planning_application_service=(
            planning_application_service
        ),
    )

    return WeeklyDebriefApplicationService(
        runtime=runtime,
        orchestrator=orchestrator,
        planning_context_factory=(
            planning_context_factory
        ),
    )
