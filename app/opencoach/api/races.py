from datetime import date
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
)
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.api.coaching.dependencies import (
    get_current_week_planning_service,
)
from opencoach.coaching.generation import (
    CurrentWeekPlanningService,
    ExistingTrainingSessionConflictError,
    WeeklyPlanningContextError,
    WeeklyTrainingGenerationError,
    WeeklyTrainingPersistenceError,
)
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.database.repositories import (
    RaceRepositoryError,
    SqlActivityRepository,
    SqlRaceRepository,
)
from opencoach.database.session import (
    get_db,
)
from opencoach.coaching.personal_advice_context import (
    load_trail_shoe_label,
)
from opencoach.database.models import AthleteProfile
from opencoach.database.repositories.race_course_repository import (
    get_race_course,
)
from opencoach.models import Race
from opencoach.api.nutrition_products import load_nutrition_products
from opencoach.planning.race_plan import (
    RacePlanInput,
    build_race_plan,
)
from opencoach.services.effort_history import load_past_efforts
from opencoach.planning.trajectory.coaching_phase_allocation import (
    InsufficientPreparationTimeError,
    calculate_minimum_preparation_weeks,
)
from opencoach.races import (
    RaceActualResult,
    RaceResultService,
)
from opencoach.schemas.race import (
    RaceActivityCandidateResponse,
    RaceActivityUpdate,
    RaceActualResultResponse,
    RaceCreate,
    RaceFuelProductResponse,
    RaceFuelResponse,
    RaceIntakeResponse,
    RacePlanEffortResponse,
    RacePlanResponse,
    RacePlanSectionResponse,
    RaceResponse,
    RaceUpdate,
)


router = APIRouter(
    prefix="/api/races",
    tags=["races"],
)


def race_affects_current_trajectory(
    race: Race,
) -> bool:
    """Indique si la course doit provoquer un refresh du coaching."""

    return (
        race.priority == "primary"
        and race.status == "planned"
    )


_PLANNING_ERRORS = (
    ExistingTrainingSessionConflictError,
    WeeklyPlanningContextError,
    WeeklyTrainingGenerationError,
    WeeklyTrainingPersistenceError,
    ValueError,
)

# Une course aussi proche change les séances de la semaine en cours : jour
# réservé, veilles protégées.
_NEAR_RACE_DAYS = 13

_TOO_SHORT_MESSAGE = (
    "Cette course est trop proche pour suivre le rythme "
    "de progression prévu. Elle est bien enregistrée, "
    "mais le planning n'a pas pu être recalculé."
)


def _is_near(race: Race) -> bool:
    return (
        race.status == "planned"
        and 0 <= (race.date - date.today()).days <= _NEAR_RACE_DAYS
    )


def _start_changed(race: Race, previous: Race | None) -> bool:
    """Non-départ (DNS) annoncé ou annulé : le plan ne vise plus la même
    course, et la récupération prévue derrière n'a plus lieu d'être."""

    if previous is None:
        return False
    if race.race_role != previous.race_role:
        # Changer la façon de la courir change l'approche et la récupération.
        return (date.today() - race.date).days <= _NEAR_RACE_DAYS
    skipped = "not_participated"
    if (race.status == skipped) == (previous.status == skipped):
        return False
    return (date.today() - race.date).days <= _NEAR_RACE_DAYS


def refresh_current_week_for_race(
    *,
    race: Race,
    athlete_profile_id: UUID,
    planning_service: CurrentWeekPlanningService,
    previous: Race | None = None,
) -> str | None:
    """Régénère la semaine et signale une préparation trop courte.

    Objectif principal à toute date ; course de préparation quand elle touche
    la semaine en cours. ``previous`` : la course avant modification.
    """

    primary = race_affects_current_trajectory(race)
    near = (
        _is_near(race)
        or (previous is not None and _is_near(previous))
        or _start_changed(race, previous)
    )
    if not primary and not near:
        return None

    available_days = (race.date - date.today()).days
    too_short = primary and (
        max(1, (available_days + 6) // 7)
        < calculate_minimum_preparation_weeks()
    )
    if too_short and not near:
        return _TOO_SHORT_MESSAGE

    try:
        planning_service.refresh(
            athlete_profile_id=athlete_profile_id,
            reference_date=date.today(),
            additional_context=(
                "course principale modifiée"
                if primary
                else "course de préparation proche modifiée",
            ),
        )
    except InsufficientPreparationTimeError:
        return _TOO_SHORT_MESSAGE if race.status == "planned" else None
    except WeeklyPlanningContextError as exc:
        # Profil incomplet : dire quoi régler plutôt qu'un échec vague.
        return (
            f"Cette course est bien enregistrée. {exc} "
            "Ensuite, touche « Créer mon programme » dans le Plan."
        )
    except _PLANNING_ERRORS:
        # La course est enregistrée : un profil incomplet ou une semaine
        # impossible à refaire ne doit pas la faire passer pour perdue.
        return (
            "Cette course est bien enregistrée, mais ta semaine "
            "n'a pas pu être recalculée."
        )

    if too_short:
        return (
            "Cette course est trop proche pour une vraie préparation : "
            "ta semaine a été allégée pour arriver en forme."
        )
    return None


def get_race_repository(
    db: Session = Depends(
        get_db
    ),
) -> SqlRaceRepository:
    """Construit le repository SQL des courses."""

    return SqlRaceRepository(
        db
    )


def get_activity_repository(
    db: Session = Depends(
        get_db
    ),
) -> SqlActivityRepository:
    """Construit le repository SQL des activités."""

    return SqlActivityRepository(
        db
    )


def to_actual_result_response(
    result: RaceActualResult,
) -> RaceActualResultResponse:
    """Convertit le résultat effectif vers le contrat API."""

    return RaceActualResultResponse(
        source=result.source,
        activity_id=result.activity_id,
        distance_km=result.distance_km,
        elevation_gain_m=(
            result.elevation_gain_m
        ),
        duration_minutes=(
            result.duration_minutes
        ),
        training_load=(
            result.training_load
        ),
    )


def to_response(
    race: Race,
    actual_result: RaceActualResult,
    *,
    planning_warning: str | None = None,
) -> RaceResponse:
    """Convertit une course métier vers sa réponse API."""

    if race.id is None:
        raise RuntimeError(
            (
                "Une course persistée doit "
                "posséder un identifiant."
            )
        )

    return RaceResponse(
        id=race.id,
        date=race.date,
        name=race.name,
        location=race.location,
        race_type=race.race_type,
        priority=race.priority,
        distance_km=race.distance_km,
        elevation_gain_m=(
            race.elevation_gain_m
        ),
        target_time_minutes=(
            race.target_time_minutes
        ),
        start_time=race.start_time,
        race_role=race.race_role,
        status=race.status,
        actual_distance_km=(
            race.actual_distance_km
        ),
        actual_elevation_gain_m=(
            race.actual_elevation_gain_m
        ),
        actual_time_minutes=(
            race.actual_time_minutes
        ),
        ranking=race.ranking,
        notes=race.notes,
        activity_id=race.activity_id,
        actual_result=(
            to_actual_result_response(
                actual_result
            )
        ),
        planning_warning=planning_warning,
    )


def build_race_response(
    race: Race,
    *,
    athlete_profile_id: UUID,
    activity_repository: SqlActivityRepository,
    planning_warning: str | None = None,
) -> RaceResponse:
    """Construit la réponse complète d'une course."""

    result_service = RaceResultService(
        activity_repository
    )

    actual_result = (
        result_service.calculate(
            athlete_profile_id,
            race,
        )
    )

    return to_response(
        race,
        actual_result,
        planning_warning=planning_warning,
    )


def create_domain_race(
    payload: RaceCreate | RaceUpdate,
    *,
    race_id: UUID | None,
) -> Race:
    """Construit le modèle métier depuis un payload API."""

    return Race(
        id=race_id,
        date=payload.date,
        name=payload.name.strip(),
        location=payload.location.strip(),
        race_type=payload.race_type,
        priority=payload.priority,
        distance_km=payload.distance_km,
        elevation_gain_m=(
            payload.elevation_gain_m
        ),
        target_time_minutes=(
            payload.target_time_minutes
        ),
        start_time=payload.start_time,
        race_role=(
            payload.race_role
            if payload.priority == "training"
            else None
        ),
        status=payload.status,
        actual_distance_km=(
            payload.actual_distance_km
        ),
        actual_elevation_gain_m=(
            payload.actual_elevation_gain_m
        ),
        actual_time_minutes=(
            payload.actual_time_minutes
        ),
        ranking=payload.ranking,
        notes=payload.notes.strip(),
        activity_id=payload.activity_id,
    )


def _keep_activity_figures(
    race: Race,
    athlete_profile_id: UUID,
    activity_repository: SqlActivityRepository,
) -> None:
    """Recopie les chiffres de la sortie : la course les garde, même si la
    sortie est dissociée ou disparaît un jour."""

    if race.activity_id is None or race.status not in {"completed", "abandoned"}:
        return
    activity = activity_repository.get_activity(
        athlete_profile_id, race.activity_id
    )
    if activity is None:
        return
    seconds = activity.moving_time_seconds or activity.elapsed_time_seconds
    if activity.distance_m:
        race.actual_distance_km = round(activity.distance_m / 1000, 2)
    if activity.elevation_gain_m is not None:
        race.actual_elevation_gain_m = activity.elevation_gain_m
    if seconds:
        race.actual_time_minutes = round(seconds / 60)


@router.get(
    "",
    response_model=list[
        RaceResponse
    ],
)
def list_races(
    start: date | None = Query(
        default=None,
    ),
    end: date | None = Query(
        default=None,
    ),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    activity_repository: SqlActivityRepository = Depends(
        get_activity_repository,
    ),
) -> list[RaceResponse]:
    """Retourne les courses de l'athlète."""

    if (
        start is None
        and end is not None
    ) or (
        start is not None
        and end is None
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "Les paramètres start et end "
                "doivent être fournis ensemble."
            ),
        )

    if (
        start is not None
        and end is not None
        and start > end
    ):
        raise HTTPException(
            status_code=422,
            detail=(
                "La date de début doit être "
                "antérieure ou égale à la date de fin."
            ),
        )

    try:
        if (
            start is not None
            and end is not None
        ):
            races = (
                repository
                .list_races_between(
                    athlete_profile_id,
                    start,
                    end,
                )
            )

        else:
            races = (
                repository
                .list_races_between(
                    athlete_profile_id,
                    date.min,
                    date.max,
                )
            )

    except RaceRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de charger les courses."
            ),
        ) from exc

    return [
        build_race_response(
            race,
            athlete_profile_id=(
                athlete_profile_id
            ),
            activity_repository=(
                activity_repository
            ),
        )
        for race in races
    ]


@router.post(
    "",
    response_model=RaceResponse,
    status_code=201,
)
def create_race(
    payload: RaceCreate,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    activity_repository: SqlActivityRepository = Depends(
        get_activity_repository,
    ),
    planning_service: CurrentWeekPlanningService = Depends(
        get_current_week_planning_service,
    ),
) -> RaceResponse:
    """Crée une nouvelle course."""

    race = create_domain_race(
        payload,
        race_id=None,
    )

    try:
        created_race = (
            repository.save_race(
                athlete_profile_id,
                race,
            )
        )

    except RaceRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de créer la course."
            ),
        ) from exc

    planning_warning = refresh_current_week_for_race(
        race=created_race,
        athlete_profile_id=(
            athlete_profile_id
        ),
        planning_service=(
            planning_service
        ),
    )

    return build_race_response(
        created_race,
        athlete_profile_id=(
            athlete_profile_id
        ),
        activity_repository=(
            activity_repository
        ),
        planning_warning=planning_warning,
    )


@router.get(
    "/{race_id}",
    response_model=RaceResponse,
)
def get_race(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    activity_repository: SqlActivityRepository = Depends(
        get_activity_repository,
    ),
) -> RaceResponse:
    """Retourne une course par identifiant."""

    try:
        race = repository.get_race(
            athlete_profile_id,
            race_id,
        )

    except RaceRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de charger la course."
            ),
        ) from exc

    if race is None:
        raise HTTPException(
            status_code=404,
            detail="Course introuvable.",
        )

    return build_race_response(
        race,
        athlete_profile_id=(
            athlete_profile_id
        ),
        activity_repository=(
            activity_repository
        ),
    )


def race_plan_input(
    race: Race,
    *,
    db: Session,
    athlete_profile_id: UUID,
    today: date | None = None,
) -> RacePlanInput:
    """Données du plan de course : profil, zones et parcours GPX éventuel."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    zones = (
        profile.heart_rate_zones
        if profile is not None
        and isinstance(profile.heart_rate_zones, dict)
        else {}
    )

    def zone_max(name: str) -> int | None:
        zone = zones.get(name)
        value = zone.get("max_bpm") if isinstance(zone, dict) else None
        return int(value) if isinstance(value, (int, float)) else None

    # Le parcours GPX, s'il existe, donne la distance et le D+ réels.
    course = (
        get_race_course(
            db,
            athlete_profile_id=athlete_profile_id,
            race_id=race.id,
        )
        if race.id is not None
        else None
    )
    distance_km = course.distance_km if course else race.distance_km
    elevation_gain_m = (
        course.elevation_gain_m
        if course and course.elevation_gain_m is not None
        else race.elevation_gain_m
    )

    aid_station_count = None
    if course is not None and isinstance(course.waypoints, list):
        aid_station_count = sum(
            1 for item in course.waypoints
            if isinstance(item, dict) and item.get("kind") == "aid"
        )

    return RacePlanInput(
        nutrition_products=load_nutrition_products(db, athlete_profile_id),
        aid_station_count=aid_station_count,
        name=race.name,
        date=race.date,
        priority=str(race.priority),
        race_role=getattr(race, "race_role", None),
        distance_km=distance_km,
        elevation_gain_m=elevation_gain_m,
        target_time_minutes=race.target_time_minutes,
        vma_kmh=profile.vma if profile else None,
        experience=profile.experience if profile else None,
        zone_two_max_bpm=zone_max("z2"),
        zone_three_max_bpm=zone_max("z3"),
        zone_four_max_bpm=zone_max("z4"),
        carbohydrates_per_hour=(
            profile.carbohydrates_per_hour if profile else None
        ),
        fluids_per_hour=profile.fluids_per_hour if profile else None,
        sodium_per_hour=profile.sodium_per_hour if profile else None,
        trail_shoe=load_trail_shoe_label(
            db,
            athlete_profile_id=athlete_profile_id,
        ),
        past_efforts=load_past_efforts(
            db,
            athlete_profile_id=athlete_profile_id,
            today=today or date.today(),
            before=race.date,
        ),
    )


@router.get(
    "/{race_id}/plan",
    response_model=RacePlanResponse,
)
def get_race_plan(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    db: Session = Depends(get_db),
) -> RacePlanResponse:
    """Plan de course personnalisé d'une course prévue."""

    try:
        race = repository.get_race(
            athlete_profile_id,
            race_id,
        )
    except RaceRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de charger la course.",
        ) from exc

    if race is None:
        raise HTTPException(
            status_code=404,
            detail="Course introuvable.",
        )

    plan = build_race_plan(
        race_plan_input(
            race,
            db=db,
            athlete_profile_id=athlete_profile_id,
        ),
        today=date.today(),
    )

    return RacePlanResponse(
        race_id=race_id,
        km_effort=plan.km_effort,
        days_until=plan.days_until,
        estimated_time_min_minutes=plan.estimated_time_min_minutes,
        estimated_time_max_minutes=plan.estimated_time_max_minutes,
        recommended_time_minutes=plan.recommended_time_minutes,
        required_vma_percent=plan.required_vma_percent,
        verdict=plan.verdict,
        summary=plan.summary,
        sections=[
            RacePlanSectionResponse(
                title=section.title,
                items=list(section.items),
            )
            for section in plan.sections
        ],
        first_hour_max_bpm=plan.first_hour_max_bpm,
        reference_efforts=[
            RacePlanEffortResponse(
                name=effort.name,
                day=effort.day,
                distance_km=round(effort.distance_km, 1),
                elevation_gain_m=round(effort.elevation_gain_m),
                moving_minutes=round(effort.moving_minutes),
                provider=effort.provider,
                provider_activity_id=effort.provider_activity_id,
            )
            for effort in plan.reference_efforts
        ],
        fuel=(
            RaceFuelResponse(
                carbs_min_per_hour=plan.fuel.carbs_min_per_hour,
                carbs_max_per_hour=plan.fuel.carbs_max_per_hour,
                quantities=[
                    RaceFuelProductResponse(name=item.name, kind=item.kind, count=item.count, product_id=item.product_id)
                    for item in plan.fuel.quantities
                ],
                **_fuel_detail(plan.fuel.nutrition),
            )
            if plan.fuel is not None
            else None
        ),
    )


def _fuel_detail(nutrition) -> dict:
    """Heures des prises et objectifs retenus, pour la frise de la page Nutrition."""

    if nutrition is None:
        return {}
    return {
        "minutes": nutrition.minutes,
        "carbs_target": nutrition.carbs_target,
        "sodium_per_hour": nutrition.sodium_per_hour,
        "sodium_target": nutrition.sodium_target,
        "fluids_per_hour_ml": nutrition.fluids_per_hour_ml,
        "schedule": [
            RaceIntakeResponse(minute=intake.minute, kind=intake.kind, name=intake.name, caffeine=intake.caffeine)
            for intake in nutrition.schedule
        ],
        "drink_minutes": list(nutrition.drink_minutes),
        "spare_kind": nutrition.spare_kind,
    }


@router.patch(
    "/{race_id}/activity",
    response_model=RaceResponse,
)
def update_race_activity(
    race_id: UUID,
    payload: RaceActivityUpdate,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    activity_repository: SqlActivityRepository = Depends(
        get_activity_repository,
    ),
) -> RaceResponse:
    """Associe ou désassocie une activité à une course."""

    try:
        race = repository.link_activity(
            athlete_profile_id,
            race_id,
            payload.activity_id,
        )

    except RaceRepositoryError as exc:
        message = str(
            exc
        )

        if message in {
            "Course introuvable.",
            "Activité introuvable.",
        }:
            raise HTTPException(
                status_code=404,
                detail=message,
            ) from exc

        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible d'associer "
                "l'activité à la course."
            ),
        ) from exc

    return build_race_response(
        race,
        athlete_profile_id=(
            athlete_profile_id
        ),
        activity_repository=(
            activity_repository
        ),
    )


@router.get(
    "/{race_id}/candidate-activities",
    response_model=list[
        RaceActivityCandidateResponse
    ],
)
def list_race_candidate_activities(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
) -> list[
    RaceActivityCandidateResponse
]:
    """Retourne les activités réalisées le jour de la course."""

    try:
        race = repository.get_race(
            athlete_profile_id,
            race_id,
        )

        if race is None:
            raise HTTPException(
                status_code=404,
                detail="Course introuvable.",
            )

        activities = (
            repository
            .list_candidate_activities_for_date(
                athlete_profile_id,
                race.date,
            )
        )

        # Même sortie chez deux fournisseurs : une seule ligne, en gardant
        # celle qui est déjà associée.
        kept = {
            activity.id
            for activity in deduplicate_activities(activities)
        }
        linked = next(
            (
                activity
                for activity in activities
                if activity.id == race.activity_id
            ),
            None,
        )
        if linked is not None and linked.id not in kept:
            kept = {linked.id} | {
                activity.id
                for activity in activities
                if activity.id in kept
                and len(deduplicate_activities([linked, activity])) == 2
            }
        activities = [
            activity
            for activity in activities
            if activity.id in kept
        ]

    except HTTPException:
        raise

    except RaceRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de rechercher "
                "les activités du jour de la course."
            ),
        ) from exc

    return [
        RaceActivityCandidateResponse(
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
            distance_m=(
                activity.distance_m
            ),
            elevation_gain_m=(
                activity.elevation_gain_m
            ),
            training_load=(
                activity.training_load
            ),
            feel=activity.feel,
        )
        for activity in activities
        if activity.id is not None
    ]


@router.put(
    "/{race_id}",
    response_model=RaceResponse,
)
def update_race(
    race_id: UUID,
    payload: RaceUpdate,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    activity_repository: SqlActivityRepository = Depends(
        get_activity_repository,
    ),
    planning_service: CurrentWeekPlanningService = Depends(
        get_current_week_planning_service,
    ),
) -> RaceResponse:
    """Met à jour une course complète."""

    try:
        existing = repository.get_race(
            athlete_profile_id,
            race_id,
        )

        if existing is None:
            raise HTTPException(
                status_code=404,
                detail="Course introuvable.",
            )

        race = create_domain_race(
            payload,
            race_id=race_id,
        )

        _keep_activity_figures(
            race, athlete_profile_id, activity_repository
        )

        updated_race = (
            repository.save_race(
                athlete_profile_id,
                race,
            )
        )

    except HTTPException:
        raise

    except RaceRepositoryError as exc:
        if (
            str(exc)
            == "Course introuvable."
        ):
            raise HTTPException(
                status_code=404,
                detail="Course introuvable.",
            ) from exc

        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de modifier la course."
            ),
        ) from exc

    planning_warning = refresh_current_week_for_race(
        race=updated_race,
        previous=existing,
        athlete_profile_id=(
            athlete_profile_id
        ),
        planning_service=(
            planning_service
        ),
    )

    return build_race_response(
        updated_race,
        athlete_profile_id=(
            athlete_profile_id
        ),
        activity_repository=(
            activity_repository
        ),
        planning_warning=planning_warning,
    )


@router.delete(
    "/{race_id}",
    status_code=204,
)
def delete_race(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlRaceRepository = Depends(
        get_race_repository,
    ),
    planning_service: CurrentWeekPlanningService = Depends(
        get_current_week_planning_service,
    ),
) -> Response:
    """Supprime une course et recalcule le planning si nécessaire."""

    try:
        existing = repository.get_race(
            athlete_profile_id,
            race_id,
        )

        if existing is None:
            raise HTTPException(
                status_code=404,
                detail="Course introuvable.",
            )

        affects_trajectory = (
            race_affects_current_trajectory(
                existing
            )
            or _is_near(existing)
        )

        repository.delete_race(
            athlete_profile_id,
            race_id,
        )

    except HTTPException:
        raise

    except RaceRepositoryError as exc:
        if (
            str(exc)
            == "Course introuvable."
        ):
            raise HTTPException(
                status_code=404,
                detail="Course introuvable.",
            ) from exc

        raise HTTPException(
            status_code=503,
            detail=(
                "Impossible de supprimer la course."
            ),
        ) from exc

    if affects_trajectory:
        try:
            planning_service.refresh(
                athlete_profile_id=athlete_profile_id,
                reference_date=date.today(),
                additional_context=(
                    "course principale supprimée"
                    if race_affects_current_trajectory(existing)
                    else "course de préparation proche supprimée",
                ),
            )
        except _PLANNING_ERRORS:
            # La course est bien supprimée : la semaine reste telle quelle.
            pass

    return Response(
        status_code=204,
    )
