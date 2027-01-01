from dataclasses import replace
from datetime import date, datetime, time, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.activity_answers import (
    ActivityDetailAnswer,
    ActivityEquipmentAnswer,
    ActivityNameAnswer,
    ActivityPassagesAnswer,
    ActivityRecordsAnswer,
    ActivityShoeAnswer,
    ActivitySportAnswer,
    ActivityWeatherAnswer,
    CompareCandidatesAnswer,
    ComparisonAnswer,
    DetailStatusAnswer,
    FileImportAnswer,
    NavigationAnswer,
    PreviewAnswer,
    SavedActivityRoute,
    WatchLapsAnswer,
)
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.database.repositories import (
    ActivityRepositoryError,
    SqlActivityRepository,
)
from opencoach.database.session import get_db
from opencoach.models import Activity
from opencoach.services.coros_activity_record import coros_activity_record


router = APIRouter(
    prefix="/api/activities",
    tags=["activities"],
)


def activity_payload(db: Session, athlete_profile_id: UUID, activity) -> ActivityDetailAnswer:
    record = coros_activity_record(db, athlete_profile_id, activity)
    return {
        "id": str(activity.id),
        "provider": activity.provider,
        "provider_activity_id": activity.provider_activity_id,
        "name": activity.name,
        "sport_type": activity.sport_type,
        "start_at": activity.start_at.isoformat(),
        "start_at_local": activity.start_at_local.isoformat() if activity.start_at_local else None,
        "distance_m": activity.distance_m,
        "elapsed_time_seconds": activity.elapsed_time_seconds,
        "moving_time_seconds": activity.moving_time_seconds,
        "elevation_gain_m": activity.elevation_gain_m,
        "elevation_loss_m": activity.elevation_loss_m,
        "average_heart_rate": activity.average_heart_rate,
        "max_heart_rate": activity.max_heart_rate,
        "average_speed_mps": activity.average_speed_mps,
        "average_power_w": activity.average_power_w,
        "average_cadence": activity.average_cadence,
        "average_stride_m": activity.average_stride_m,
        "calories": activity.calories,
        "training_load": activity.training_load,
        "coros_detail": record.get("activity_detail") if record else None,
        "coros_record": record,
        **_page_extras(db, athlete_profile_id, activity, record),
    }


def _page_extras(
    db: Session,
    athlete_profile_id: UUID,
    activity,
    coros_record: dict | None = None,
) -> dict:
    """Données de la page d'une sortie : détail, séance, analyse du coach."""
    from sqlalchemy import select

    from opencoach.training.heart_rate_quality import without_unreliable_heart_rate
    from opencoach.coaching.activity_analysis import (
        ActivityAnalysisInput,
        analyze_activity,
    )
    from opencoach.coaching.athlete_feel import athlete_feel
    from opencoach.coaching.training_effect import parse_training_effect
    from opencoach.database.models import AthleteProfile, Race, TrainingSession
    from opencoach.database.repositories import SqlActivityDetailRepository
    from opencoach.coaching.endurance import LONG_RUN_SECONDS
    from opencoach.services.endurance import (
        OUTDOOR_RUNNING,
        load_endurance_outings,
        outing_temperature,
    )
    from opencoach.training.activity_detail_view import (
        build_activity_detail_view,
    )
    from opencoach.training.activity_segments import (
        best_efforts,
        detect_climbs,
    )

    detail = SqlActivityDetailRepository(db).get_activity_detail(
        athlete_profile_id,
        activity.id,
    )
    profile = db.get(AthleteProfile, athlete_profile_id)
    view = build_activity_detail_view(
        detail,
        profile.heart_rate_zones if profile is not None else None,
    )
    session = db.scalar(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.activity_id == activity.id,
        )
    )
    race = db.scalar(
        select(Race).where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.activity_id == activity.id,
        )
    )
    climbs = detect_climbs(detail)
    feel = athlete_feel(
        coros_activity_detail=(coros_record or {}).get("activity_detail"),
        intervals_feel=getattr(activity, "feel", None),
    )
    earlier, temperature = (), None
    if (activity.moving_time_seconds or 0) >= LONG_RUN_SECONDS and activity.sport_type in OUTDOOR_RUNNING:
        earlier = tuple(
            load_endurance_outings(
                db,
                athlete_profile_id,
                today=activity.start_at.date(),
                before=activity.start_at,
            )
        )
        temperature = outing_temperature(db, activity.id)
    # FC douteuse : l'analyse se fait sans elle, et le dit (la courbe reste affichée telle quelle).
    _, analysed_detail, heart_rate_quality = without_unreliable_heart_rate(activity, detail)
    analysis = analyze_activity(
        ActivityAnalysisInput(
            sport_type=activity.sport_type,
            moving_time_seconds=(
                activity.moving_time_seconds or activity.elapsed_time_seconds
            ),
            distance_m=activity.distance_m,
            elevation_gain_m=activity.elevation_gain_m,
            average_cadence=activity.average_cadence,
            detail=analysed_detail,
            heart_rate_zones=view["heart_rate_zones"] if heart_rate_quality.reliable else None,
            session_type=session.type if session is not None else None,
            feel_level=feel["level"] if feel else None,
            feel_label=feel["label"] if feel else None,
            training_effect=parse_training_effect((coros_record or {}).get("activity_detail")),
            climbs=climbs,
            earlier_outings=earlier,
            temperature_c=temperature,
            is_race=race is not None,
        )
    )
    if analysis is not None and not heart_rate_quality.reliable:
        analysis = replace(analysis, observations=(
            f"FC laissée de côté : {heart_rate_quality.reason}. La lecture se fait à l'allure et à la durée.",
            *analysis.observations,
        ))
    return {
        "device_name": getattr(activity, "device_name", None),
        "detail": view,
        "training_session": (
            {
                "id": str(session.id),
                "title": session.title,
                "type": session.type,
                "date": session.date.isoformat(),
                "status": session.status,
            }
            if session is not None
            else None
        ),
        "race": (
            {
                "id": str(race.id),
                "name": race.name,
                "date": race.date.isoformat(),
                "status": race.status,
            }
            if race is not None
            else None
        ),
        "coach_analysis": (
            {
                "summary": analysis.summary,
                "observations": list(analysis.observations),
                "advice": list(analysis.advice),
                "metrics": analysis.metrics,
                "split_observation": analysis.split_observation,
            }
            if analysis is not None
            else None
        ),
        "climbs": climbs,
        "best_efforts": best_efforts(detail, activity.sport_type),
        "athlete_feel": feel,
        "navigation": _navigation(db, athlete_profile_id, activity),
        "equipment": _equipment(db, athlete_profile_id, activity),
    }


def _shoe_payload(shoe) -> ActivityShoeAnswer:
    return {
        "id": shoe.id,
        "model": shoe.model,
        "brand": shoe.brand,
        "category": shoe.category,
        "distance_km": round(shoe.distance_km or 0.0, 1),
        "active": shoe.active,
    }


def _equipment(db: Session, athlete_profile_id: UUID, activity) -> ActivityEquipmentAnswer:
    """Chaussure utilisée (modifiable) et montre."""
    from sqlalchemy import select

    from opencoach.database.models import Shoe
    from opencoach.database.repositories.sql_activity_equipment_assignment import (
        SqlActivityEquipmentAssignmentRepository,
    )

    assignment = SqlActivityEquipmentAssignmentRepository(db).get_for_activity(
        athlete_profile_id=athlete_profile_id,
        activity_id=activity.id,
    )
    shoes = db.scalars(
        select(Shoe)
        .where(Shoe.athlete_profile_id == athlete_profile_id)
        .order_by(Shoe.active.desc(), Shoe.model)
    ).all()
    current = next(
        (shoe for shoe in shoes if assignment is not None and shoe.id == assignment.shoe_id),
        None,
    )
    return {
        "shoe": _shoe_payload(current) if current is not None else None,
        "shoe_options": [
            _shoe_payload(shoe)
            for shoe in shoes
            if shoe.active or shoe is current
        ],
        "shoe_editable": assignment is not None or any(
            _counts_after_reference(activity, shoe) for shoe in shoes
        ),
        # Un fichier importé (Strava…) peut venir d'un autre appareil :
        # pas de repli sur la montre du profil.
        "watch": getattr(activity, "device_name", None) or (
            None if getattr(activity, "provider", None) == "fit" else _profile_watch(db, athlete_profile_id)
        ),
    }


def _profile_watch(db: Session, athlete_profile_id: UUID) -> str | None:
    """Montre active du profil, à défaut du nom lu dans le fichier FIT."""
    from sqlalchemy import select

    from opencoach.database.models import Watch

    watch = db.scalar(
        select(Watch)
        .where(Watch.athlete_profile_id == athlete_profile_id, Watch.active.is_(True))
        .limit(1)
    )
    if watch is None:
        return None
    return " ".join(part for part in (watch.brand, watch.model) if part) or None


def _counts_after_reference(activity, shoe) -> bool:
    """Une sortie antérieure au kilométrage de départ y est déjà comptée."""
    reference = shoe.mileage_reference_at
    return reference is None or activity.start_at >= reference


def _navigation(db: Session, athlete_profile_id: UUID, activity) -> NavigationAnswer:
    """Sorties précédente et suivante (ordre chronologique)."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel

    def neighbour(newer: bool):
        column = ActivityModel.start_at
        row = db.scalar(
            select(ActivityModel)
            .where(
                ActivityModel.athlete_profile_id == athlete_profile_id,
                ActivityModel.id != activity.id,
                column > activity.start_at if newer else column < activity.start_at,
            )
            .order_by(column.asc() if newer else column.desc())
            .limit(1)
        )
        if row is None:
            return None
        return {
            "provider": row.provider,
            "provider_activity_id": row.provider_activity_id,
            "name": row.name,
        }

    return {"previous": neighbour(False), "next": neighbour(True)}


class ActivityShoeUpdate(BaseModel):
    shoe_id: str | None = None


# Sports proposés quand l'athlète corrige le type d'une sortie (libellés COROS,
# même liste dans frontend/src/core/activities/sportLabels.ts).
ACTIVITY_SPORT_LABELS = (
    "Course extérieure",
    "Trail",
    "Course sur tapis",
    "Piste",
    "Marche",
    "Randonnée",
    "Vélo",
    "Vélo d'intérieur",
    "Natation piscine",
    "Eau libre",
    "Renforcement musculaire",
    "Entraînement hybride",
    "Cardio en salle",
    "Yoga",
    "Football",
    "Ski de fond",
    "Ski",
    "Autre",
)


class ActivitySportUpdate(BaseModel):
    sport_type: str



def _follow_on_extra_session(db, activity, **values) -> None:
    """Une séance en plus porte le nom et le sport de sa sortie : ils la suivent partout (Plan, Aujourd'hui, Coach)."""
    from sqlalchemy import update

    from opencoach.database.models import TrainingSession

    db.execute(
        update(TrainingSession)
        .where(
            TrainingSession.activity_id == activity.id,
            TrainingSession.athlete_profile_id == activity.athlete_profile_id,
            TrainingSession.type == "supplementary",
        )
        .values(**values)
    )


@router.put("/{activity_id}/sport")
def update_activity_sport(
    activity_id: UUID,
    payload: ActivitySportUpdate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivitySportAnswer:
    """Corrige le sport d'une sortie (ex. du ski de fond importé comme course)."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel

    if payload.sport_type not in ACTIVITY_SPORT_LABELS:
        raise HTTPException(status_code=422, detail="Sport inconnu.")
    activity = db.scalar(select(ActivityModel).where(
        ActivityModel.id == activity_id,
        ActivityModel.athlete_profile_id == athlete_profile_id,
    ))
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    activity.sport_type = payload.sport_type
    activity.sport_locked = True
    _follow_on_extra_session(db, activity, sport_type=payload.sport_type)
    db.commit()
    return {"sport_type": activity.sport_type}


class ActivityNameUpdate(BaseModel):
    name: str


@router.put("/{activity_id}/name")
def update_activity_name(
    activity_id: UUID,
    payload: ActivityNameUpdate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityNameAnswer:
    """Renomme une sortie ; la synchro ne remplacera plus ce nom."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel

    name = " ".join(payload.name.split())
    if not name:
        raise HTTPException(status_code=422, detail="Donne un nom à la sortie.")
    if len(name) > 120:
        raise HTTPException(status_code=422, detail="Nom trop long (120 caractères au plus).")
    activity = db.scalar(select(ActivityModel).where(
        ActivityModel.id == activity_id,
        ActivityModel.athlete_profile_id == athlete_profile_id,
    ))
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    activity.name = name
    activity.name_locked = True
    _follow_on_extra_session(db, activity, title=name)
    db.commit()
    return {"name": activity.name}


@router.put("/{activity_id}/shoe")
def update_activity_shoe(
    activity_id: UUID,
    payload: ActivityShoeUpdate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityEquipmentAnswer:
    """Change (ou retire) la chaussure d'une sortie et recalcule les compteurs."""
    from sqlalchemy import delete, select

    from opencoach.database.models import Activity as ActivityModel
    from opencoach.database.models import ActivityEquipmentAssignment, Shoe
    from opencoach.database.repositories.sql_activity_equipment_assignment import (
        ActivityEquipmentAssignmentError,
        SqlActivityEquipmentAssignmentRepository,
    )
    from opencoach.equipment.mileage_service import (
        EquipmentMileageError,
        EquipmentMileageService,
    )

    activity = db.scalar(select(ActivityModel).where(
        ActivityModel.id == activity_id,
        ActivityModel.athlete_profile_id == athlete_profile_id,
    ))
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")

    repository = SqlActivityEquipmentAssignmentRepository(db)
    previous = repository.get_for_activity(
        athlete_profile_id=athlete_profile_id,
        activity_id=activity.id,
    )
    previous_shoe_id = previous.shoe_id if previous is not None else None

    try:
        if payload.shoe_id is None:
            db.execute(delete(ActivityEquipmentAssignment).where(
                ActivityEquipmentAssignment.athlete_profile_id == athlete_profile_id,
                ActivityEquipmentAssignment.activity_id == activity.id,
            ))
            db.flush()
        else:
            shoe = db.scalar(select(Shoe).where(
                Shoe.id == payload.shoe_id,
                Shoe.athlete_profile_id == athlete_profile_id,
            ))
            if shoe is None:
                raise HTTPException(status_code=404, detail="Chaussure introuvable.")
            if previous is None and not _counts_after_reference(activity, shoe):
                raise HTTPException(
                    status_code=422,
                    detail=(
                        "Cette sortie est antérieure au kilométrage de départ "
                        "de la paire : elle y est déjà comptée."
                    ),
                )
            repository.assign_shoe(
                athlete_profile_id=athlete_profile_id,
                activity_id=activity.id,
                shoe_id=shoe.id,
                distance_km=(activity.distance_m or 0.0) / 1000.0,
                assignment_source="manual",
            )
        mileage = EquipmentMileageService(db)
        for shoe_id in {previous_shoe_id, payload.shoe_id} - {None}:
            mileage.recalculate_shoe(
                athlete_profile_id=athlete_profile_id,
                shoe_id=shoe_id,
            )
        db.commit()
    except (ActivityEquipmentAssignmentError, EquipmentMileageError) as exc:
        db.rollback()
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    return _equipment(db, athlete_profile_id, activity)


@router.get("/{activity_id}/passages")
def get_activity_passages(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityPassagesAnswer:
    """Tes autres passages sur les montées, descentes et la boucle de cette sortie."""
    from opencoach.database.models import Activity as ActivityModel
    from opencoach.services.route_passages import activity_passages

    activity = db.get(ActivityModel, activity_id)
    if activity is None or activity.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    return activity_passages(db, athlete_profile_id, activity)


@router.get("/{activity_id}/records")
def get_activity_records(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityRecordsAnswer:
    """Records battus par cette sortie (de toujours ou de l'année)."""
    from opencoach.database.models import Activity as ActivityModel
    from opencoach.services.personal_records import activity_records

    activity = db.get(ActivityModel, activity_id)
    if activity is None or activity.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    return {"records": activity_records(db, athlete_profile_id, activity)}


@router.get("/{activity_id}/weather")
def get_activity_weather(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityWeatherAnswer:
    """Météo pendant la sortie (point de départ GPS, sinon lieu du profil)."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel
    from opencoach.database.models import AthleteProfile
    from opencoach.database.repositories import SqlActivityDetailRepository
    from opencoach.training.activity_detail_view import first_position
    from opencoach.weather.activity_weather import (
        ActivityWeatherError,
        activity_weather,
    )

    activity = db.scalar(select(ActivityModel).where(
        ActivityModel.id == activity_id,
        ActivityModel.athlete_profile_id == athlete_profile_id,
    ))
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")

    position = first_position(
        SqlActivityDetailRepository(db).get_activity_detail(
            athlete_profile_id,
            activity.id,
        )
    )
    location = "gps"
    if position is None:
        profile = db.get(AthleteProfile, athlete_profile_id)
        if profile is None or profile.latitude is None or profile.longitude is None:
            return {"available": False, "location": None, "weather": None}
        position = (profile.latitude, profile.longitude)
        location = "profile"

    try:
        weather = activity_weather(
            latitude=position[0],
            longitude=position[1],
            start_at=activity.start_at,
            duration_seconds=(
                activity.elapsed_time_seconds or activity.moving_time_seconds or 0
            ),
        )
    except ActivityWeatherError:
        raise HTTPException(
            status_code=503,
            detail="Météo indisponible pour le moment.",
        ) from None

    return {
        "available": weather is not None,
        "location": location,
        "weather": weather,
    }


def get_activity_repository(
    db: Session = Depends(get_db),
) -> SqlActivityRepository:
    return SqlActivityRepository(db)


@router.post("/import-fit")
async def import_fit_file(
    request: Request,
    file_name: str = Query(default="sortie.fit", max_length=255),
    race_id: UUID | None = Query(default=None),
    name: str | None = Query(default=None, max_length=200),
    sport: str | None = Query(default=None, max_length=100),
    archive: bool = Query(default=False),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> FileImportAnswer:
    """Importe une sortie depuis un fichier FIT, GPX ou TCX envoyé brut.

    ``race_id`` : associe aussitôt la sortie à cette course.
    ``name``, ``sport``, ``archive`` : sortie lue dans une archive Strava
    (le navigateur ouvre le ZIP et envoie les sorties une par une).
    """
    from opencoach.database.repositories.sql_race import (
        RaceRepositoryError,
        SqlRaceRepository,
    )
    from opencoach.integrations.fit_file import FitFileError
    from opencoach.services.fit_import import (
        MAX_FIT_BYTES,
        PROVIDER_LABELS,
        import_activity_file,
    )

    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_FIT_BYTES:
        raise HTTPException(status_code=413, detail="Le fichier dépasse 25 Mo.")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_FIT_BYTES:
            raise HTTPException(status_code=413, detail="Le fichier dépasse 25 Mo.")
    if not data:
        raise HTTPException(status_code=422, detail="Le fichier est vide.")

    # Lecture du fichier et écriture hors de la boucle du serveur : les autres
    # requêtes (de tous les athlètes) restent servies pendant ce calcul.
    def _work():
        try:
            result = import_activity_file(
                db,
                athlete_profile_id,
                bytes(data),
                file_name=file_name,
                name=name,
                sport=sport,
                source="Import en lot" if archive else "Fichier FIT",
            )
        except FitFileError as exc:
            db.rollback()
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        activity = result.activity
        if result.created:
            try:
                from opencoach.equipment.auto_assignment import assign_new_activities_to_shoes

                assign_new_activities_to_shoes(db, athlete_profile_id)
                db.commit()
            except Exception:  # noqa: BLE001  (le compteur des chaussures est secondaire)
                db.rollback()

        linked = False
        if race_id is not None:
            try:
                SqlRaceRepository(db).link_activity(athlete_profile_id, race_id, activity.id)
                linked = True
            except RaceRepositoryError as exc:
                raise HTTPException(status_code=404, detail=str(exc)) from exc

        if result.created:
            message = "Sortie importée."
        else:
            source = PROVIDER_LABELS.get(activity.provider, activity.provider)
            message = f"Cette sortie existe déjà ({source}) : elle est réutilisée."
        return {
            "activity_id": str(activity.id),
            "provider": activity.provider,
            "provider_activity_id": activity.provider_activity_id,
            "name": activity.name,
            "created": result.created,
            "linked_race": linked,
            "message": message,
        }

    return await run_in_threadpool(_work)


@router.get("")
def list_activities(
    since: date | None = None,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id,
    ),
    repository: SqlActivityRepository = Depends(
        get_activity_repository,
    ),
) -> list[Activity]:
    """Sorties, sans doublon ; ``since`` limite à la période affichée."""
    try:
        if since is not None:
            return repository.list_activities_between(
                athlete_profile_id,
                since,
                date.today() + timedelta(days=1),
            )
        return repository.list_activities(
            athlete_profile_id,
        )
    except ActivityRepositoryError as exc:
        raise HTTPException(
            status_code=503,
            detail="Impossible de charger les activités.",
        ) from exc


@router.get("/previews")
def list_activity_previews(
    since: date | None = None,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, PreviewAnswer]:
    """Vignettes de la liste : tracé GPS ou profil cardiaque, par identifiant de sortie."""
    from opencoach.services.activity_previews import activity_previews

    started_after = None
    if since is not None:
        # Marge d'un jour : ``start_at`` est en UTC, la période en heure locale.
        started_after = datetime.combine(since - timedelta(days=1), time.min)
    return activity_previews(db, athlete_profile_id, started_after=started_after)


@router.get("/{activity_id}/detail")
def get_activity_detail(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityDetailAnswer:
    """Retourne la fiche activité et le détail COROS conservé à l'import."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel

    activity = db.scalar(
        select(ActivityModel).where(
            ActivityModel.id == activity_id,
            ActivityModel.athlete_profile_id == athlete_profile_id,
        )
    )
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")

    return activity_payload(db, athlete_profile_id, activity)


def _own_activity(db: Session, athlete_profile_id: UUID, activity_id: UUID):
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel

    activity = db.scalar(
        select(ActivityModel).where(
            ActivityModel.id == activity_id,
            ActivityModel.athlete_profile_id == athlete_profile_id,
        )
    )
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    return activity


@router.get("/{activity_id}/watch-laps")
def get_watch_laps(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> WatchLapsAnswer:
    """Tours enregistrés par la montre COROS, pour une sortie dont le détail manque."""
    from opencoach.services.watch_laps import watch_laps

    return {"laps": watch_laps(db, _own_activity(db, athlete_profile_id, activity_id))}


@router.get("/{activity_id}/gpx")
def export_activity_gpx(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    """Trace complète de la sortie : heure, altitude, FC, cadence, puissance."""
    from opencoach.planning.planned_route import gpx_file_name
    from opencoach.services.activity_route import ActivityRouteError, activity_gpx, route_name

    activity = _own_activity(db, athlete_profile_id, activity_id)
    try:
        content = activity_gpx(db, activity)
    except ActivityRouteError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return Response(
        content=content,
        media_type="application/gpx+xml",
        headers={"Content-Disposition": f'attachment; filename="{gpx_file_name(route_name(activity))}"'},
    )


@router.post("/{activity_id}/route")
def save_activity_as_route(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SavedActivityRoute:
    """Range la trace de la sortie dans « Mes parcours » (une seule fois)."""
    from opencoach.services.activity_route import ActivityRouteError, is_complete, save_activity_route

    activity = _own_activity(db, athlete_profile_id, activity_id)
    try:
        route, created = save_activity_route(db, activity)
    except ActivityRouteError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {
        "id": str(route.id),
        "name": route.name,
        "created": created,
        "complete": is_complete(route, activity),
    }


_FETCH_MESSAGES = {
    "unsupported": (422, "Le détail de ce type de sortie n'est pas disponible."),
    "quota": (429, "COROS refuse pour l'instant : limite de fichiers du jour atteinte. Réessaie demain."),
    "unavailable": (
        404,
        "COROS ne fournit plus le fichier de cette sortie (seulement celles des trois derniers mois environ). "
        "Exporte-le depuis l'application COROS, puis importe-le ici.",
    ),
    "failed": (502, "Le fichier de la montre est illisible pour cette sortie."),
}


@router.post("/{activity_id}/detail/fetch")
def fetch_activity_detail(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> DetailStatusAnswer:
    """Récupère à la demande le détail COROS d'une sortie plus ancienne."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel
    from opencoach.integrations.coros.client import CorosMcpClient
    from opencoach.integrations.coros.errors import CorosMcpAuthenticationError
    from opencoach.services import coros_activity_details as details

    activity = db.scalar(
        select(ActivityModel).where(
            ActivityModel.id == activity_id,
            ActivityModel.athlete_profile_id == athlete_profile_id,
        )
    )
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    if activity.provider != "coros":
        raise HTTPException(status_code=422, detail=_FETCH_MESSAGES["unsupported"][1])

    try:
        token = details.coros_access_token(db, athlete_profile_id)
        if token is None:
            raise HTTPException(status_code=409, detail="Reconnecte COROS dans les réglages.")
        status = details.import_single_activity_detail(
            db, athlete_profile_id, activity, CorosMcpClient(token)
        )
    except CorosMcpAuthenticationError as exc:
        raise HTTPException(status_code=409, detail="Reconnecte COROS dans les réglages.") from exc
    if status in _FETCH_MESSAGES:
        code, message = _FETCH_MESSAGES[status]
        raise HTTPException(status_code=code, detail=message)
    return {"status": status}


@router.post("/{activity_id}/detail/upload")
async def upload_activity_detail(
    activity_id: UUID,
    request: Request,
    file_name: str = Query(default="sortie.fit", max_length=255),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> DetailStatusAnswer:
    """Complète une sortie avec le fichier FIT, GPX ou TCX exporté de la montre (envoyé brut)."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel
    from opencoach.integrations.fit_file import FitFileError
    from opencoach.services.fit_import import MAX_FIT_BYTES, DetailMismatchError, attach_detail_from_file

    activity = db.scalar(
        select(ActivityModel).where(
            ActivityModel.id == activity_id,
            ActivityModel.athlete_profile_id == athlete_profile_id,
        )
    )
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_FIT_BYTES:
            raise HTTPException(status_code=413, detail="Le fichier dépasse 25 Mo.")
    if not data:
        raise HTTPException(status_code=422, detail="Le fichier est vide.")
    # Lecture du fichier et écriture hors de la boucle du serveur : les autres
    # requêtes (de tous les athlètes) restent servies pendant ce calcul.
    def _work():
        try:
            status = attach_detail_from_file(db, athlete_profile_id, activity, bytes(data), file_name=file_name)
        except DetailMismatchError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except (FitFileError, ValueError) as exc:
            db.rollback()
            raise HTTPException(status_code=422, detail="Ce fichier est illisible : il faut le fichier FIT, GPX ou TCX de la sortie.") from exc
        return {"status": status}

    return await run_in_threadpool(_work)


@router.get("/provider/{provider}/{provider_activity_id}/detail")
def get_activity_detail_by_provider_id(
    provider: str,
    provider_activity_id: str,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ActivityDetailAnswer:
    """Retourne le détail d'une activité via son identifiant fournisseur, sans dépendre d'une séance Coach."""
    from sqlalchemy import select

    from opencoach.database.models import Activity as ActivityModel

    activity = db.scalar(
        select(ActivityModel).where(
            ActivityModel.provider == provider,
            ActivityModel.provider_activity_id == provider_activity_id,
            ActivityModel.athlete_profile_id == athlete_profile_id,
        )
    )
    if activity is None:
        raise HTTPException(status_code=404, detail="Activité introuvable.")

    return activity_payload(db, athlete_profile_id, activity)


@router.get("/{activity_id}/compare-candidates")
def get_compare_candidates(
    activity_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> CompareCandidatesAnswer:
    """Sorties à comparer avec celle-ci : au même endroit d'abord, puis les dernières du même sport."""

    from opencoach.services.activity_compare import compare_candidates

    try:
        return compare_candidates(db, athlete_profile_id, activity_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.get("/{activity_id}/compare/{other_id}")
def get_activity_compare(
    activity_id: UUID,
    other_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ComparisonAnswer:
    """Deux sorties côte à côte : chiffres, allure et cœur au fil de la distance, montées et descentes."""

    from opencoach.services.activity_compare import compare_activities

    try:
        return compare_activities(db, athlete_profile_id, activity_id, other_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
