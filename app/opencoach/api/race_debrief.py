"""Bilan d'une course terminée ou abandonnée."""

from datetime import date, datetime, time, timedelta
from hashlib import sha256
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from opencoach.services.climb_profile import load_climb_profile
from opencoach.api.activities import activity_payload
from opencoach.api.race_courses import load_race
from opencoach.api.races import (
    get_race_repository,
    race_plan_input,
)
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.database.models import Activity
from opencoach.database.models.activity_detail import ActivityStream
from opencoach.database.models.race_debrief import RaceDebriefRecord
from opencoach.database.repositories import (
    RaceRepositoryError,
    SqlRaceRepository,
)
from opencoach.database.repositories.race_course_repository import (
    get_race_course,
)
from opencoach.database.session import get_db
from opencoach.models import Race
from opencoach.planning.race_course import (
    PaceContext,
    build_course_plan,
    points_from_json,
    waypoints_from_json,
)
from opencoach.planning.race_debrief import (
    RaceDebriefInput,
    build_race_debrief,
)
from opencoach.planning.race_plan import build_race_plan
from opencoach.schemas.race_debrief import (
    RaceDebriefAidStopResponse,
    RaceDebriefNextRaceResponse,
    RaceDebriefPacingResponse,
    RaceDebriefRecoveryResponse,
    RaceDebriefResponse,
    RaceDebriefSectionResponse,
    RaceDebriefTerrainResponse,
)


router = APIRouter(
    prefix="/api/races",
    tags=["races"],
)

# À augmenter quand le calcul du bilan change : les bilans gardés sont refaits.
DEBRIEF_VERSION = 3
_DEBRIEF_STATUSES = ("completed", "abandoned")


def _race_activity(
    db: Session,
    athlete_profile_id: UUID,
    race: Race,
) -> Activity | None:
    if race.activity_id is None:
        return None
    return db.scalar(
        select(Activity).where(
            Activity.id == race.activity_id,
            Activity.athlete_profile_id == athlete_profile_id,
        )
    )


def _streams(db: Session, activity: Activity) -> dict[str, list]:
    rows = db.scalars(
        select(ActivityStream).where(
            ActivityStream.activity_id == activity.id,
            ActivityStream.stream_type.in_(("distance", "time")),
        )
    ).all()
    return {
        row.stream_type: row.data
        for row in rows
        if isinstance(row.data, list)
    }


def _next_race(
    repository: SqlRaceRepository,
    db: Session,
    athlete_profile_id: UUID,
    race: Race,
) -> RaceDebriefNextRaceResponse | None:
    try:
        upcoming = repository.list_upcoming_races(
            athlete_profile_id,
            max(race.date + timedelta(days=1), date.today()),
        )
    except RaceRepositoryError:
        return None
    if not upcoming:
        return None
    following = upcoming[0]
    plan = build_race_plan(
        race_plan_input(
            following,
            db=db,
            athlete_profile_id=athlete_profile_id,
        ),
        today=date.today(),
    )
    return RaceDebriefNextRaceResponse(
        id=following.id,
        name=following.name,
        date=following.date,
        estimated_time_min_minutes=plan.estimated_time_min_minutes,
        estimated_time_max_minutes=plan.estimated_time_max_minutes,
        target_time_minutes=following.target_time_minutes,
        verdict=plan.verdict,
    )


@router.get(
    "/{race_id}/debrief",
    response_model=RaceDebriefResponse,
)
def get_race_debrief(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceDebriefResponse:
    """Bilan d'une course, gardé en base une fois établi.

    Refait seulement si le résultat, la sortie ou le parcours change ; la
    prochaine course, elle, est toujours relue.
    """

    race = load_race(repository, athlete_profile_id, race_id)
    if race.status not in _DEBRIEF_STATUSES:
        raise HTTPException(
            status_code=409,
            detail="Le bilan est disponible une fois la course courue.",
        )

    activity = _race_activity(db, athlete_profile_id, race)
    course = get_race_course(
        db,
        athlete_profile_id=athlete_profile_id,
        race_id=race_id,
    )
    signature = _signature(db, race, activity, course)
    record = db.scalar(
        select(RaceDebriefRecord).where(
            RaceDebriefRecord.race_id == race_id,
            RaceDebriefRecord.athlete_profile_id == athlete_profile_id,
        )
    )
    if record is None or record.signature != signature:
        debrief = _build_debrief(db, athlete_profile_id, race, activity, course)
        payload = debrief.model_dump(mode="json")
        if record is None:
            record = RaceDebriefRecord(
                race_id=race_id, athlete_profile_id=athlete_profile_id
            )
            db.add(record)
        record.signature = signature
        record.payload = payload
        try:
            db.commit()
        except IntegrityError:
            # Deux lectures en même temps : l'autre vient d'enregistrer le même.
            db.rollback()
    else:
        debrief = RaceDebriefResponse.model_validate(record.payload)

    debrief.next_race = _next_race(repository, db, athlete_profile_id, race)
    return debrief


def _signature(db: Session, race: Race, activity: Activity | None, course) -> str:
    """Empreinte de tout ce que l'athlète ou la montre peut changer."""

    streams = []
    if activity is not None:
        streams = sorted(
            db.scalars(
                select(ActivityStream.stream_type).where(
                    ActivityStream.activity_id == activity.id
                )
            ).all()
        )
    parts = [
        DEBRIEF_VERSION,
        race.status, race.date, race.priority, race.distance_km,
        race.elevation_gain_m, race.target_time_minutes,
        race.actual_distance_km, race.actual_elevation_gain_m,
        race.actual_time_minutes,
        activity and (
            activity.id, activity.distance_m, activity.elevation_gain_m,
            activity.moving_time_seconds, activity.elapsed_time_seconds,
            activity.sport_type,
        ),
        streams,
        course and (course.id, course.created_at, course.distance_km),
    ]
    return sha256(repr([str(part) for part in parts]).encode()).hexdigest()


def _activity_notes(
    db: Session,
    athlete_profile_id: UUID,
    activity: Activity | None,
    pacing_known: bool,
) -> list[str]:
    if activity is None:
        return []
    analysis = activity_payload(db, athlete_profile_id, activity)["coach_analysis"]
    if analysis is None:
        return []
    return [
        text
        for text in analysis["observations"]
        if not (pacing_known and text == analysis["split_observation"])
    ]


def _build_debrief(
    db: Session,
    athlete_profile_id: UUID,
    race: Race,
    activity: Activity | None,
    course,
) -> RaceDebriefResponse:
    """Temps, tronçons, allure, lecture de la sortie et récupération."""

    finished = race.status == "completed"

    # Estimation telle qu'elle était la veille de la course.
    plan_input = race_plan_input(
        race,
        db=db,
        athlete_profile_id=athlete_profile_id,
        today=race.date - timedelta(days=1),
    )
    before = build_race_plan(plan_input, today=race.date - timedelta(days=1))

    streams = _streams(db, activity) if activity is not None else {}

    moving = elapsed = None
    distance = race.actual_distance_km
    elevation = race.actual_elevation_gain_m
    if activity is not None:
        if activity.moving_time_seconds:
            moving = activity.moving_time_seconds / 60
        if activity.elapsed_time_seconds:
            elapsed = activity.elapsed_time_seconds / 60
        if activity.distance_m:
            distance = activity.distance_m / 1000
        if activity.elevation_gain_m is not None:
            elevation = activity.elevation_gain_m
    if moving is None and elapsed is None and race.actual_time_minutes:
        moving = float(race.actual_time_minutes)
    if finished:
        distance = distance or race.distance_km
    if elevation is None and finished:
        elevation = race.elevation_gain_m

    target = race.target_time_minutes
    planned_total = target or before.recommended_time_minutes
    sections = ()
    if course is not None and planned_total:
        sections = build_course_plan(
            points_from_json(course.points),
            waypoints_from_json(course.waypoints),
            total_minutes=planned_total,
            context=PaceContext(primary=race.priority == "primary"),
            climb_profile=load_climb_profile(
                db,
                athlete_profile_id=athlete_profile_id,
                before=datetime.combine(race.date, time.min),
            ),
        ).sections

    debrief = build_race_debrief(
        RaceDebriefInput(
            race_date=race.date,
            priority=str(race.priority),
            target_minutes=target,
            estimate_min_minutes=before.estimated_time_min_minutes,
            estimate_max_minutes=before.estimated_time_max_minutes,
            moving_minutes=moving,
            elapsed_minutes=elapsed,
            distance_km=distance,
            elevation_gain_m=elevation,
            planned_sections=sections,
            course_distance_km=course.distance_km if course else None,
            stream_distance_m=tuple(streams.get("distance") or ()),
            stream_time_s=tuple(streams.get("time") or ()),
            finished=finished,
            aid_stations=tuple(
                (point.name, point.distance_km)
                for point in (waypoints_from_json(course.waypoints) if course is not None else ())
                if point.kind == "aid"
            ),
        )
    )

    return RaceDebriefResponse(
        race_id=race.id,
        status=race.status,
        distance_km=None if distance is None else round(distance, 2),
        verdict=debrief.verdict,
        headline=debrief.headline,
        race_minutes=debrief.race_minutes,
        target_minutes=target,
        estimated_time_min_minutes=before.estimated_time_min_minutes,
        estimated_time_max_minutes=before.estimated_time_max_minutes,
        delta_target_minutes=debrief.delta_target_minutes,
        stop_minutes=debrief.stop_minutes,
        sections=[
            RaceDebriefSectionResponse(
                index=item.index,
                kind=item.kind,
                start_km=item.start_km,
                end_km=item.end_km,
                planned_minutes=item.planned_minutes,
                actual_minutes=item.actual_minutes,
                delta_minutes=item.delta_minutes,
            )
            for item in debrief.sections
        ],
        pacing=(
            RaceDebriefPacingResponse(
                first_half_minutes=debrief.pacing.first_half_minutes,
                second_half_minutes=debrief.pacing.second_half_minutes,
                split_ratio=debrief.pacing.split_ratio,
                planned_split_ratio=debrief.pacing.planned_split_ratio,
            )
            if debrief.pacing
            else None
        ),
        highlights=list(debrief.highlights),
        recovery=(
            RaceDebriefRecoveryResponse(
                easy_days=debrief.recovery.easy_days,
                intensity_from=debrief.recovery.intensity_from,
                items=list(debrief.recovery.items),
            )
            if debrief.recovery
            else None
        ),
        activity_notes=_activity_notes(
            db, athlete_profile_id, activity, debrief.pacing is not None
        ),
        next_race=None,
        terrain=[
            RaceDebriefTerrainResponse(
                kind=item.kind, planned_minutes=item.planned_minutes,
                actual_minutes=item.actual_minutes, delta_minutes=item.delta_minutes,
            )
            for item in debrief.terrain
        ],
        aid_stops=[
            RaceDebriefAidStopResponse(name=item.name, km=item.km, minutes=item.minutes)
            for item in debrief.aid_stops
        ],
    )
