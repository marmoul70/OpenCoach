"""Parcours GPX d'une course : import, lecture et suppression."""

from datetime import date
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    Response,
)
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from opencoach.services.climb_profile import load_climb_profile
from opencoach.api.races import (
    get_race_repository,
    race_plan_input,
)
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.database.models.race_course import RaceCourse
from opencoach.database.repositories import (
    RaceRepositoryError,
    SqlRaceRepository,
)
from opencoach.database.repositories.race_course_repository import (
    delete_race_course,
    get_race_course,
    save_race_course,
)
from opencoach.database.session import get_db
from opencoach.models import Race
from opencoach.planning.race_course import (
    MAX_GPX_BYTES,
    GpxError,
    PaceContext,
    build_course_plan,
    downsample,
    parse_gpx,
    points_from_json,
    waypoints_from_json,
)
from opencoach.planning.race_plan import build_race_plan
from opencoach.schemas.race_course import (
    RaceCourseResponse,
    RaceCourseSectionResponse,
    RaceCourseWaypointResponse,
)


router = APIRouter(
    prefix="/api/races",
    tags=["races"],
)

_PROFILE_POINTS = 400
_TRACK_POINTS = 700


def load_race(
    repository: SqlRaceRepository,
    athlete_profile_id: UUID,
    race_id: UUID,
) -> Race:
    try:
        race = repository.get_race(athlete_profile_id, race_id)
    except RaceRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de charger la course.",
        ) from exc
    if race is None:
        raise HTTPException(status_code=404, detail="Course introuvable.")
    return race


def race_day_heat(
    race: Race,
    points: list,
    *,
    duration_minutes: float | None,
    usual_fluids_per_hour_ml: float | None,
    today: date | None = None,
) -> tuple[int | None, float | None]:
    """Eau par heure majorée et température maximale prévues au départ du GPX.

    Seulement pour une course prévue dans l'horizon des prévisions ;
    Open-Meteo indisponible : quantités habituelles.
    """
    from opencoach.weather.race_weather import (
        FORECAST_HORIZON_DAYS,
        RaceWeatherError,
        heat_adjusted_fluids,
        race_forecast,
    )

    days_until = (race.date - (today or date.today())).days
    if (
        not points
        or str(race.status) != "planned"
        or not 0 <= days_until < FORECAST_HORIZON_DAYS
    ):
        return None, None
    try:
        weather = race_forecast(
            latitude=points[0].latitude,
            longitude=points[0].longitude,
            race_date=race.date,
            duration_minutes=duration_minutes,
            start_time=race.start_time,
        )
    except RaceWeatherError:
        return None, None
    fluids = heat_adjusted_fluids(weather, usual_fluids_per_hour_ml)
    return fluids, (weather or {}).get("temperature_max_c") if fluids else None


def build_course_response(
    race: Race,
    record: RaceCourse,
    *,
    db: Session,
    athlete_profile_id: UUID,
) -> RaceCourseResponse:
    plan_input = race_plan_input(
        race,
        db=db,
        athlete_profile_id=athlete_profile_id,
    )
    race_plan = build_race_plan(plan_input, today=date.today())

    total = race_plan.recommended_time_minutes or race.target_time_minutes
    time_basis = None
    if total:
        time_basis = (
            "target"
            if race.target_time_minutes and total == race.target_time_minutes
            else "estimate"
        )

    points = points_from_json(record.points)
    waypoints = waypoints_from_json(record.waypoints)
    heat_fluids, heat_max = race_day_heat(
        race,
        points,
        duration_minutes=total,
        usual_fluids_per_hour_ml=plan_input.fluids_per_hour,
    )
    plan = build_course_plan(
        points,
        waypoints,
        total_minutes=total,
        context=PaceContext(
            zone_two_max_bpm=plan_input.zone_two_max_bpm,
            zone_three_max_bpm=plan_input.zone_three_max_bpm,
            zone_four_max_bpm=plan_input.zone_four_max_bpm,
            primary=plan_input.priority == "primary",
            fluids_per_hour=heat_fluids or plan_input.fluids_per_hour,
            carbohydrates_per_hour=plan_input.carbohydrates_per_hour,
            gel_carbs_g=next(
                (
                    item.carbohydrates_g
                    for item in plan_input.nutrition_products
                    if item.kind == "gel" and not item.caffeine_mg
                ),
                None,
            ),
        ),
        climb_profile=load_climb_profile(db, athlete_profile_id=athlete_profile_id),
    )

    return RaceCourseResponse(
        race_id=record.race_id,
        file_name=record.file_name,
        distance_km=record.distance_km,
        elevation_gain_m=record.elevation_gain_m,
        elevation_loss_m=record.elevation_loss_m,
        total_minutes=total,
        time_basis=time_basis,
        pace_activity_count=plan.personal_activity_count,
        slowdown_percent=plan.slowdown_percent,
        slowdown_outing_count=plan.slowdown_outing_count,
        heat_fluids_per_hour_ml=heat_fluids,
        heat_temperature_max_c=heat_max,
        profile=[
            [round(point.distance_m / 1000, 3), point.elevation_m]
            for point in downsample(points, _PROFILE_POINTS)
        ],
        track=[
            [point.latitude, point.longitude, round(point.distance_m / 1000, 3)]
            for point in downsample(points, _TRACK_POINTS)
        ],
        sections=[
            RaceCourseSectionResponse(
                index=section.index,
                kind=section.kind,
                start_km=section.start_km,
                end_km=section.end_km,
                distance_km=section.distance_km,
                elevation_gain_m=section.elevation_gain_m,
                elevation_loss_m=section.elevation_loss_m,
                start_elevation_m=section.start_elevation_m,
                end_elevation_m=section.end_elevation_m,
                average_grade_percent=section.average_grade_percent,
                minutes=section.minutes,
                arrival_minutes=section.arrival_minutes,
                advice=section.advice,
            )
            for section in plan.sections
        ],
        waypoints=[
            RaceCourseWaypointResponse(
                name=item.waypoint.name,
                kind=item.waypoint.kind,
                distance_km=item.waypoint.distance_km,
                latitude=item.waypoint.latitude,
                longitude=item.waypoint.longitude,
                arrival_minutes=item.arrival_minutes,
                advice=item.advice,
            )
            for item in plan.waypoints
        ],
    )


@router.get(
    "/{race_id}/course",
    response_model=RaceCourseResponse,
)
def get_course(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceCourseResponse:
    """Parcours GPX de la course, découpé avec les temps de passage."""

    race = load_race(repository, athlete_profile_id, race_id)
    record = get_race_course(
        db,
        athlete_profile_id=athlete_profile_id,
        race_id=race_id,
    )
    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Aucun parcours importé pour cette course.",
        )
    return build_course_response(
        race,
        record,
        db=db,
        athlete_profile_id=athlete_profile_id,
    )


@router.put(
    "/{race_id}/course",
    response_model=RaceCourseResponse,
)
async def upload_course(
    race_id: UUID,
    request: Request,
    file_name: str = Query(default="parcours.gpx", max_length=255),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceCourseResponse:
    """Importe (ou remplace) le fichier GPX du parcours, envoyé brut."""

    race = load_race(repository, athlete_profile_id, race_id)

    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_GPX_BYTES:
        raise HTTPException(status_code=413, detail="Le fichier dépasse 15 Mo.")

    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_GPX_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Le fichier dépasse 15 Mo.",
            )

    # Lecture du fichier et écriture hors de la boucle du serveur : les autres
    # requêtes (de tous les athlètes) restent servies pendant ce calcul.
    def _work():
        try:
            course = parse_gpx(bytes(data))
        except GpxError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        record = save_race_course(
            db,
            athlete_profile_id=athlete_profile_id,
            race_id=race_id,
            course=course,
            file_name=file_name.strip() or "parcours.gpx",
        )
        return build_course_response(
            race,
            record,
            db=db,
            athlete_profile_id=athlete_profile_id,
        )

    return await run_in_threadpool(_work)


@router.delete(
    "/{race_id}/course",
    status_code=204,
)
def remove_course(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> Response:
    """Supprime le parcours importé."""

    load_race(repository, athlete_profile_id, race_id)
    if not delete_race_course(
        db,
        athlete_profile_id=athlete_profile_id,
        race_id=race_id,
    ):
        raise HTTPException(status_code=404, detail="Aucun parcours importé.")
    return Response(status_code=204)


@router.post(
    "/{race_id}/course/coros",
    status_code=204,
)
def send_course_to_coros(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> Response:
    """Range le parcours de la course dans « Parcours » de l'application COROS."""

    from opencoach.services.coros_routes import CorosRouteError, send_route_to_coros

    race = load_race(repository, athlete_profile_id, race_id)
    record = get_race_course(db, athlete_profile_id=athlete_profile_id, race_id=race_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Aucun parcours importé pour cette course.")
    try:
        send_route_to_coros(db, athlete_profile_id, name=race.name, gpx=_course_gpx(race.name, record))
    except CorosRouteError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return Response(status_code=204)



def _course_gpx(name: str, record) -> str:
    """GPX du parcours enregistré : la trace et ses repères (ravitos, points notés par l'athlète)."""

    from opencoach.planning.planned_route import build_gpx
    from opencoach.planning.race_course import points_from_json

    track = [(point.latitude, point.longitude, point.elevation_m) for point in points_from_json(record.points)]
    waypoints = [
        {"name": item["name"], "latitude": item["latitude"], "longitude": item["longitude"]}
        for item in (record.waypoints or [])
        if isinstance(item, dict) and {"name", "latitude", "longitude"} <= item.keys()
    ]
    return build_gpx(name, track, waypoints)


@router.get("/{race_id}/course/gpx")
def download_course_gpx(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> Response:
    """Le parcours de la course en GPX, pour l'ouvrir dans l'éditeur et y poser des repères."""

    from opencoach.planning.planned_route import gpx_file_name

    race = load_race(repository, athlete_profile_id, race_id)
    record = get_race_course(db, athlete_profile_id=athlete_profile_id, race_id=race_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Aucun parcours importé pour cette course.")
    return Response(
        content=_course_gpx(race.name, record),
        media_type="application/gpx+xml",
        headers={"Content-Disposition": f'attachment; filename="{gpx_file_name(race.name)}"'},
    )
