from dataclasses import asdict
from datetime import date
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
)
from sqlalchemy.orm import Session

from opencoach.api.coaching.dependencies import get_weekly_planning_context_builder
from opencoach.api.coaching.long_run_plan import planned_long_run_peaks
from opencoach.api.training_session_serializers import (
    _debrief_response,
    to_response,
)
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching.breathing import strength_breath
from opencoach.coaching.drills import drills_for
from opencoach.coaching.personal_advice import (
    PersonalAdvice,
    build_personal_advice,
)
from opencoach.coaching.personal_advice_context import (
    load_personal_advice_context,
)
from opencoach.coaching.session_brief import (
    build_session_brief,
    split_long_run_finish,
    step_cue,
    step_guide,
)
from opencoach.coaching.session_guidance import (
    SessionGuidance,
    SessionGuidanceStep,
    build_session_guidance,
)
from opencoach.coaching.warmups import strength_warmup_payload
from opencoach.config import (
    get_threshold_settings,
)
from opencoach.database.models.shoe import (
    Shoe as ShoeModel,
)
from opencoach.database.models.training_session import (
    TrainingSession as TrainingSessionModel,
)
from opencoach.database.repositories import (
    SqlTrainingSessionRepository,
    TrainingSessionRepositoryError,
)
from opencoach.database.repositories.sql_activity import (
    SqlActivityRepository,
)
from opencoach.database.repositories.sql_activity_detail import (
    SqlActivityDetailRepository,
)
from opencoach.database.repositories.sql_activity_equipment_assignment import (
    ActivityEquipmentAssignmentError,
    SqlActivityEquipmentAssignmentRepository,
)
from opencoach.database.repositories.sql_session_execution_analysis import (
    SqlSessionExecutionAnalysisRepository,
)
from opencoach.database.repositories.sql_training_session_validation import (
    SqlTrainingSessionValidationWriter,
    TrainingSessionValidationPersistenceError,
)
from opencoach.database.session import get_db
from opencoach.equipment.mileage_service import (
    EquipmentMileageError,
    EquipmentMileageService,
)
from opencoach.equipment.proposal_service import (
    EquipmentProposalService,
)
from opencoach.models import TrainingSession
from opencoach.planning.sessions.prescription.exercise_guide import guide_for
from opencoach.planning.sessions.prescription.strength import parse_strength_exercises
from opencoach.planning.sessions.watch_guidance import pace_guided
from opencoach.schemas.training_session import (
    SessionBriefResponse,
    SessionExecutionDebriefResponse,
    SessionGuidanceIntensityTargetResponse,
    SessionGuidanceResponse,
    SessionGuidanceStepResponse,
    SessionPersonalAdviceResponse,
    StrengthExerciseResponse,
    TrainingActivityCandidateResponse,
    TrainingAvailableActivityResponse,
    TrainingEquipmentProposalResponse,
    TrainingEquipmentShoeResponse,
    TrainingSessionActivityUpdate,
    TrainingSessionCreate,
    TrainingSessionResponse,
    TrainingSessionStatusUpdate,
    TrainingSessionValidateRequest,
    TrainingSessionValidationResponse,
)
from opencoach.services.session_debrief import SessionDebriefBuilder
from opencoach.services.session_purpose import load_session_purpose
from opencoach.training import (
    match_activity_to_session,
)
from opencoach.training.extra_session import is_extra_session
from opencoach.training.session_execution.validation_service import (
    TrainingSessionActivityNotFoundError,
    TrainingSessionAlreadyValidatedError,
    TrainingSessionInvalidPrescriptionError,
    TrainingSessionMissingActivityDetailError,
    TrainingSessionNotFoundError,
    ValidateTrainingSessionService,
)

router = APIRouter(
    prefix="/api/training-sessions",
    tags=["training"],
)


def get_training_session_repository(
    db: Session = Depends(get_db),
) -> SqlTrainingSessionRepository:
    """Construit le repository SQL des séances."""

    return SqlTrainingSessionRepository(db)



@router.get(
    "",
    response_model=list[TrainingSessionResponse],
)
def list_training_sessions(
    start: date = Query(...),
    end: date = Query(...),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> list[TrainingSessionResponse]:
    """Retourne les séances comprises dans une période."""

    try:
        sessions = repository.list_sessions_between(
            athlete_profile_id,
            start,
            end,
        )

    except TrainingSessionRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de charger les séances.",
        ) from exc

    return [
        to_response(session)
        for session in sessions
    ]

@router.post(
    "",
    response_model=TrainingSessionResponse,
    status_code=201,
)
def create_training_session(
    payload: TrainingSessionCreate,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> TrainingSessionResponse:
    """Crée une séance d'entraînement supplémentaire."""

    session = TrainingSession(
        id=None,
        date=payload.date,
        type=payload.type,
        sport_type=payload.sport_type,
        title=payload.title,
        description=payload.description,
        duration_minutes=payload.duration_minutes,
        distance_km=payload.distance_km,
        elevation_gain_m=payload.elevation_gain_m,
        intensity=payload.intensity,
        heart_rate_zone=payload.heart_rate_zone,
        status=payload.status,
        activity_id=payload.activity_id,
    )

    try:
        created_session = repository.save_session(
            athlete_profile_id,
            session,
        )

    except TrainingSessionRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de créer la séance.",
        ) from exc

    return to_response(
        created_session,
    )

@router.get(
    "/available-activities",
    response_model=list[
        TrainingAvailableActivityResponse
    ],
)
def list_available_activities(
    session_date: date = Query(
        alias="date",
    ),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> list[TrainingAvailableActivityResponse]:
    """Retourne les activités non liées disponibles pour une date."""

    try:
        activities = (
            repository
            .list_unlinked_activities_for_date(
                athlete_profile_id,
                session_date,
            )
        )

    except TrainingSessionRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de rechercher les "
                "activités disponibles du jour."
            ),
        ) from exc

    return [
        TrainingAvailableActivityResponse(
            id=activity.id,
            provider=activity.provider,
            provider_activity_id=(
                activity.provider_activity_id
            ),
            name=activity.name,
            sport_type=activity.sport_type,
            start_at_local=(
                activity.start_at_local.isoformat()
                if activity.start_at_local
                else None
            ),
            moving_time_seconds=(
                activity.moving_time_seconds
            ),
            distance_m=activity.distance_m,
            elevation_gain_m=(
                activity.elevation_gain_m
            ),
            training_load=activity.training_load,
            feel=activity.feel,
        )
        for activity in activities
        if activity.id is not None
    ]

@router.get(
    "/{session_id}",
    response_model=TrainingSessionResponse,
)
def get_training_session(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> TrainingSessionResponse:
    """Retourne une séance par identifiant."""

    try:
        session = repository.get_session(
            athlete_profile_id,
            session_id,
        )

    except TrainingSessionRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de charger la séance.",
        ) from exc

    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Séance introuvable.",
        )

    return to_response(session)


@router.patch(
    "/{session_id}/status",
    response_model=TrainingSessionResponse,
)
def update_training_session_status(
    session_id: UUID,
    payload: TrainingSessionStatusUpdate,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> TrainingSessionResponse:
    """Modifie le statut d'une séance."""

    try:
        session = repository.update_status(
            athlete_profile_id,
            session_id,
            payload.status,
        )

    except TrainingSessionRepositoryError as exc:
        if str(exc) == "Séance introuvable.":
            raise HTTPException(
                status_code=404,
                detail="Séance introuvable.",
            ) from exc

        raise HTTPException(
            status_code=503,
            detail="Impossible de modifier la séance.",
        ) from exc

    return to_response(session)


@router.patch(
    "/{session_id}/activity",
    response_model=TrainingSessionResponse,
)
def update_training_session_activity(
    session_id: UUID,
    payload: TrainingSessionActivityUpdate,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> TrainingSessionResponse:
    """Associe ou désassocie une activité à une séance."""

    try:
        session = repository.link_activity(
            athlete_profile_id,
            session_id,
            payload.activity_id,
        )

    except TrainingSessionRepositoryError as exc:
        message = str(exc)

        if message in {
            "Séance introuvable.",
            "Activité introuvable.",
        }:
            raise HTTPException(
                status_code=404,
                detail=message,
            ) from exc

        raise HTTPException(
            status_code=503,
            detail="Impossible d'associer l'activité.",
        ) from exc

    return to_response(session)


@router.get(
    "/{session_id}/candidate-activities",
    response_model=list[TrainingActivityCandidateResponse],
)
def list_candidate_activities(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository,
    ),
) -> list[TrainingActivityCandidateResponse]:
    """Retourne les activités réalisées le jour de la séance."""

    try:
        session = repository.get_session(
            athlete_profile_id,
            session_id,
        )

        if session is None:
            raise HTTPException(
                status_code=404,
                detail="Séance introuvable.",
            )

        activities = (
            repository.list_candidate_activities_for_date(
                athlete_profile_id,
                session.date,
            )
        )

    except TrainingSessionRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de rechercher les activités du jour."
            ),
        ) from exc

    candidates = []

    for activity in activities:
        if activity.id is None:
            continue

        match = match_activity_to_session(
            session,
            activity,
        )

        candidates.append(
            (
                activity,
                match,
            )
        )

    candidates.sort(
        key=lambda item: item[1].score,
        reverse=True,
    )

    thresholds = get_threshold_settings()

    best_match_threshold = (
        thresholds
        .activity_matching
        .best_match_score
    )

    best_activity_id = (
        candidates[0][0].id
        if (
            candidates
            and candidates[0][1].score
            >= best_match_threshold
        )
        else None
    )

    return [
        TrainingActivityCandidateResponse(
            id=activity.id,
            provider=activity.provider,
            provider_activity_id=(
                activity.provider_activity_id
            ),
            name=activity.name,
            sport_type=activity.sport_type,
            start_at_local=(
                activity.start_at_local.isoformat()
                if activity.start_at_local
                else None
            ),
            moving_time_seconds=(
                activity.moving_time_seconds
            ),
            distance_m=activity.distance_m,
            elevation_gain_m=activity.elevation_gain_m,
            feel=activity.feel,
            match_score=match.score,
            best_match=(
                activity.id == best_activity_id
            ),
            sport_matches=match.sport_matches,
            sport_score=match.sport_score,
            distance_score=match.distance_score,
            duration_score=match.duration_score,
            elevation_score=match.elevation_score,
        )
        for activity, match in candidates
    ]


@router.get(
    "/{session_id}/equipment-proposal",
    response_model=TrainingEquipmentProposalResponse,
)
def get_training_session_equipment_proposal(
    session_id: UUID,
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    db: Session = Depends(get_db),
) -> TrainingEquipmentProposalResponse:
    """Propose la chaussure OpenCoach pour une activité."""

    training_repository = (
        SqlTrainingSessionRepository(db)
    )

    training_session = (
        training_repository.get_session(
            athlete_profile_id,
            session_id,
        )
    )

    if training_session is None:
        raise HTTPException(
            status_code=404,
            detail="Séance introuvable.",
        )

    activity_repository = SqlActivityRepository(
        db
    )

    activity = activity_repository.get_activity(
        athlete_profile_id,
        activity_id,
    )

    if activity is None:
        raise HTTPException(
            status_code=404,
            detail="Activité introuvable.",
        )

    database_shoes = (
        db.query(ShoeModel)
        .filter(
            ShoeModel.athlete_profile_id
            == athlete_profile_id,
            ShoeModel.active.is_(True),
        )
        .all()
    )

    from opencoach.models.profile import Shoe

    shoes = [
        Shoe(
            id=shoe.id,
            brand=shoe.brand,
            model=shoe.model,
            active=shoe.active,
            category=shoe.category,
            preferred=shoe.preferred,
            distance_km=shoe.distance_km,
            warning_distance_km=(
                shoe.warning_distance_km
            ),
            max_distance_km=(
                shoe.max_distance_km
            ),
        )
        for shoe in database_shoes
    ]

    proposal = (
        EquipmentProposalService()
        .propose_shoe(
            activity=activity,
            shoes=shoes,
        )
    )

    compatible_ids = set(
        proposal.compatible_shoe_ids
    )

    compatible_by_id = {
        shoe.id: shoe
        for shoe in database_shoes
        if shoe.id in compatible_ids
    }
    # La paire choisie pour la séance passe avant la proposition automatique.
    session_row = db.get(TrainingSessionModel, session_id)
    selected_shoe_id = proposal.selected_shoe_id
    if session_row is not None and session_row.shoe_id in compatible_by_id:
        selected_shoe_id = session_row.shoe_id

    return TrainingEquipmentProposalResponse(
        activity_id=activity_id,
        activity_category=(
            proposal.activity_category.value
        ),
        selected_shoe_id=selected_shoe_id,
        shoes=[
            TrainingEquipmentShoeResponse(
                id=shoe_id,
                brand=(
                    compatible_by_id[shoe_id].brand
                ),
                model=(
                    compatible_by_id[shoe_id].model
                ),
                category=(
                    compatible_by_id[
                        shoe_id
                    ].category
                ),
                preferred=(
                    compatible_by_id[
                        shoe_id
                    ].preferred
                ),
            )
            for shoe_id
            in proposal.compatible_shoe_ids
        ],
    )


@router.get(
    "/{session_id}/guidance",
    response_model=SessionGuidanceResponse,
)
def get_training_session_guidance(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    db: Session = Depends(get_db),
) -> SessionGuidanceResponse:
    """Retourne la fiche explicative complète d'une séance."""

    repository = (
        SqlTrainingSessionRepository(
            db
        )
    )

    session = repository.get_session(
        athlete_profile_id,
        session_id,
    )

    if session is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "Séance d'entraînement "
                "introuvable."
            ),
        )

    guidance = (
        build_session_guidance(
            session
        )
    )

    advice, brief = _advice_and_brief(
        db,
        athlete_profile_id=athlete_profile_id,
        session=session,
        guidance=guidance,
    )

    def map_step(
        step: SessionGuidanceStep,
        phase: str,
    ) -> SessionGuidanceStepResponse:
        return SessionGuidanceStepResponse(
            title=step.title,
            description=(
                step.description
            ),
            duration_minutes=(
                step.duration_minutes
            ),
            intensity_target=(
                step.intensity_target
            ),
            heart_rate_target=(
                step.heart_rate_target
            ),
            intensity_targets=[
                SessionGuidanceIntensityTargetResponse(
                    reference=target.reference,
                    label=target.label,
                    minimum=target.minimum,
                    maximum=target.maximum,
                    unit=target.unit,
                    speed_min_kmh=(
                        target.speed_min_kmh
                    ),
                    speed_max_kmh=(
                        target.speed_max_kmh
                    ),
                    pace_fastest_seconds_per_km=(
                        target.pace_fastest_seconds_per_km
                    ),
                    pace_slowest_seconds_per_km=(
                        target.pace_slowest_seconds_per_km
                    ),
                )
                for target
                in step.intensity_targets
            ],
            repetitions=(
                step.repetitions
            ),
            work_distance_meters=(
                step.work_distance_meters
            ),
            repetition_fast_seconds=(
                step.repetition_fast_seconds
            ),
            repetition_slow_seconds=(
                step.repetition_slow_seconds
            ),
            recovery_description=(
                step.recovery_description
            ),
            intervals=[
                {"work": row.work, "recovery": row.recovery}
                for row in step.intervals
            ],
            interval_rounds=step.interval_rounds,
            work_total=step.work_total,
            guide=step_guide(
                session.type, phase, step.title,
                paced=pace_guided(session.type, session.prescription),
            ),
            cue=step_cue(session, step, phase),
        )

    return SessionGuidanceResponse(
        session_type=(
            guidance.session_type
        ),
        objective=(
            guidance.objective
        ),
        coach_rationale=(
            load_session_purpose(db, athlete_profile_id, session)
            or guidance.coach_rationale
        ),
        terrain_recommendation=(
            guidance.terrain_recommendation
        ),
        preparation=list(
            guidance.preparation
        ),
        warmup=[
            map_step(step, "warmup")
            for step
            in guidance.warmup
        ],
        main_set=[
            map_step(step, "main")
            for step
            in split_long_run_finish(session, guidance.main_set)
        ],
        cooldown=[
            map_step(step, "cooldown")
            for step
            in guidance.cooldown
        ],
        execution_advice=list(
            guidance.execution_advice
        ),
        warnings=list(
            guidance.warnings
        ),
        analysis_targets=list(
            guidance.analysis_targets
        ),
        personal_advice=[
            SessionPersonalAdviceResponse(
                category=item.category,
                title=item.title,
                message=item.message,
            )
            for item in advice
        ],
        brief=brief,
        exercises=(exercises := _strength_exercises(session)),
        warmup_exercises=strength_warmup_payload([item.name for item in exercises]) if exercises else [],
        drills=drills_for(
            session.type, trail="trail" in (session.sport_type or "").lower()
        ),
    )


def _strength_exercises(session) -> list[StrengthExerciseResponse]:
    """Exercices d'une séance de renforcement (vide si elle n'est pas détaillée)."""

    if not session.type.startswith("strength"):
        return []
    structure = (session.prescription or {}).get("work_structure")
    description = structure.get("description") if isinstance(structure, dict) else None
    exercises = []
    for exercise in parse_strength_exercises(description or ""):
        guide = guide_for(exercise.name)
        exercises.append(
            StrengthExerciseResponse(
                name=exercise.name,
                sets=exercise.sets,
                reps=exercise.reps,
                how=guide.how if guide else None,
                avoid=guide.avoid if guide else None,
                breath=strength_breath(exercise.name),
            )
        )
    return exercises


def _advice_and_brief(
    db: Session,
    *,
    athlete_profile_id: UUID,
    session: TrainingSession,
    guidance: SessionGuidance,
) -> tuple[tuple[PersonalAdvice, ...], SessionBriefResponse | None]:
    """Conseils « Pour toi » et essentiel d'une séance encore à faire."""

    if session.status != "planned" or session.type == "rest":
        return (), None

    today = date.today()
    row = db.get(TrainingSessionModel, session.id) if session.id else None
    context = load_personal_advice_context(
        db,
        athlete_profile_id=athlete_profile_id,
        session_date=session.date,
        today=today,
        chosen_shoe_id=row.shoe_id if row is not None else None,
    )
    advice = build_personal_advice(session, context, today=today)
    brief = build_session_brief(session, guidance, advice, context)
    return advice, SessionBriefResponse.model_validate(asdict(brief))


def _free_activity(db: Session, athlete_profile_id: UUID, session_id: UUID, activity_id: UUID) -> None:
    """Une sortie ne compte qu'une fois : elle ne peut pas porter deux séances.

    Si elle est déjà sur une séance en plus qui n'existait que pour elle (ajoutée depuis la
    sortie, hors programme, pas sur une montre), l'athlète réunit les deux en la choisissant
    pour cette séance-ci : la séance en double disparaît. Sinon, on lui dit laquelle la porte.
    """

    from sqlalchemy import delete as sql_delete
    from sqlalchemy import select

    from opencoach.api.training_session_serializers import deletion_refusal
    from opencoach.database.models import SessionExecutionAnalysis
    from opencoach.database.models import TrainingSession as SessionModel

    holder = db.scalar(
        select(SessionModel).where(
            SessionModel.athlete_profile_id == athlete_profile_id,
            SessionModel.activity_id == activity_id,
            SessionModel.id != session_id,
        )
    )
    if holder is None:
        return
    if not is_extra_session(holder) or deletion_refusal(holder) is not None:
        raise HTTPException(
            status_code=409,
            detail=f"Cette sortie est déjà associée à la séance « {holder.title} ».",
        )
    db.execute(sql_delete(SessionExecutionAnalysis).where(SessionExecutionAnalysis.training_session_id == holder.id))
    db.delete(holder)
    db.flush()


@router.post(
    "/{session_id}/validate",
    response_model=(
        TrainingSessionValidationResponse
    ),
)
def validate_training_session(
    session_id: UUID,
    payload: TrainingSessionValidateRequest,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    db: Session = Depends(
        get_db
    ),
    context_builder=Depends(get_weekly_planning_context_builder),
) -> TrainingSessionValidationResponse:
    """Valide l'activité choisie explicitement par l'athlète."""

    _free_activity(db, athlete_profile_id, session_id, payload.activity_id)

    service = ValidateTrainingSessionService(
        training_session_repository=(
            SqlTrainingSessionRepository(
                db
            )
        ),
        activity_repository=(
            SqlActivityRepository(
                db
            )
        ),
        activity_detail_repository=(
            SqlActivityDetailRepository(
                db
            )
        ),
        validation_writer=(
            SqlTrainingSessionValidationWriter(
                db
            )
        ),
        debrief_builder=SessionDebriefBuilder(
            db,
            athlete_profile_id,
            payload.activity_id,
            planned_peaks=planned_long_run_peaks(athlete_profile_id, context_builder, db),
        ),
    )

    # --------------------------------------------------------
    # Matériel réellement utilisé
    # --------------------------------------------------------
    #
    # L'affectation est flushée avant la validation.
    # Le writer de validation effectue ensuite la transaction
    # normale : l'affectation et la clôture restent dans le même
    # cycle SQL.
    #
    # Le kilométrage est recalculé depuis la baseline et
    # les affectations avant le commit de validation.
    #
    if payload.shoe_id is not None:
        activity_repository = (
            SqlActivityRepository(db)
        )

        selected_activity = (
            activity_repository.get_activity(
                athlete_profile_id,
                payload.activity_id,
            )
        )

        if selected_activity is None:
            raise HTTPException(
                status_code=404,
                detail="Activité introuvable.",
            )

        selected_shoe = (
            db.query(ShoeModel)
            .filter(
                ShoeModel.id
                == payload.shoe_id,
                ShoeModel.athlete_profile_id
                == athlete_profile_id,
                ShoeModel.active.is_(True),
            )
            .one_or_none()
        )

        if selected_shoe is None:
            raise HTTPException(
                status_code=422,
                detail=(
                    "La paire sélectionnée "
                    "est introuvable ou inactive."
                ),
            )

        database_shoes = (
            db.query(ShoeModel)
            .filter(
                ShoeModel.athlete_profile_id
                == athlete_profile_id,
                ShoeModel.active.is_(True),
            )
            .all()
        )

        from opencoach.models.profile import Shoe

        domain_shoes = [
            Shoe(
                id=shoe.id,
                brand=shoe.brand,
                model=shoe.model,
                active=shoe.active,
                category=shoe.category,
                preferred=shoe.preferred,
                distance_km=shoe.distance_km,
                warning_distance_km=(
                    shoe.warning_distance_km
                ),
                max_distance_km=(
                    shoe.max_distance_km
                ),
            )
            for shoe in database_shoes
        ]

        proposal = (
            EquipmentProposalService()
            .propose_shoe(
                activity=selected_activity,
                shoes=domain_shoes,
            )
        )

        assignment_source = (
            "automatic"
            if (
                proposal.selected_shoe_id
                == payload.shoe_id
            )
            else "manual"
        )

        assignment_repository = (
            SqlActivityEquipmentAssignmentRepository(
                db
            )
        )

        previous_assignment = (
            assignment_repository.get_for_activity(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                activity_id=(
                    payload.activity_id
                ),
            )
        )

        previous_shoe_id = (
            previous_assignment.shoe_id
            if previous_assignment is not None
            else None
        )

        try:
            assignment_repository.assign_shoe(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                activity_id=(
                    payload.activity_id
                ),
                shoe_id=(
                    payload.shoe_id
                ),
                distance_km=(
                    (
                        selected_activity.distance_m
                        or 0.0
                    )
                    / 1000.0
                ),
                assignment_source=(
                    assignment_source
                ),
            )

            mileage_service = (
                EquipmentMileageService(db)
            )

            # La nouvelle affectation a déjà été flushée par
            # le repository. Le SUM voit donc immédiatement
            # la distance réellement affectée à cette paire.
            mileage_service.recalculate_shoe(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                shoe_id=payload.shoe_id,
            )

            # En cas de changement de paire, l'ancienne doit
            # également perdre les kilomètres de l'activité.
            if (
                previous_shoe_id is not None
                and previous_shoe_id
                != payload.shoe_id
            ):
                mileage_service.recalculate_shoe(
                    athlete_profile_id=(
                        athlete_profile_id
                    ),
                    shoe_id=previous_shoe_id,
                )

        except (
            ActivityEquipmentAssignmentError,
            EquipmentMileageError,
        ) as exc:
            db.rollback()

            raise HTTPException(
                status_code=422,
                detail=str(exc),
            ) from exc

    try:
        result = service.execute(
            athlete_profile_id=(
                athlete_profile_id
            ),
            training_session_id=(
                session_id
            ),
            activity_id=(
                payload.activity_id
            ),
        )

    except (
        TrainingSessionNotFoundError
    ) as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except (
        TrainingSessionActivityNotFoundError
    ) as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except (
        TrainingSessionAlreadyValidatedError
    ) as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    except (
        TrainingSessionMissingActivityDetailError
    ) as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    except (
        TrainingSessionInvalidPrescriptionError
    ) as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    except (
        TrainingSessionValidationPersistenceError
    ) as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de valider "
                "la séance."
            ),
        ) from exc

    return TrainingSessionValidationResponse(
        session=to_response(
            result.session
        ),
        analysis=_debrief_response(
            result.analysis
        ),
    )


@router.get(
    "/{session_id}/debrief",
    response_model=(
        SessionExecutionDebriefResponse
    ),
)
def get_training_session_debrief(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    db: Session = Depends(
        get_db
    ),
) -> SessionExecutionDebriefResponse:
    """Retourne le débriefing d'une séance validée."""

    repository = (
        SqlSessionExecutionAnalysisRepository(
            db
        )
    )

    try:
        analysis = (
            repository.get_for_session(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                training_session_id=(
                    session_id
                ),
            )
        )

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de charger "
                "le débriefing."
            ),
        ) from exc

    if analysis is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "Aucun débriefing n'existe "
                "pour cette séance."
            ),
        )

    return _debrief_response(
        analysis
    )
