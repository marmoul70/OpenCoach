"""« Trouver une pente » : montées d'une pente choisie autour d'un point."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import TrainingSession
from opencoach.database.session import get_db
from opencoach.integrations.route_planner import RouteLegError
from opencoach.services import slope_finder as service

router = APIRouter(prefix="/api/climbs", tags=["climbs"])

Latitude = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
Elevation = Annotated[float, Field(ge=-500, le=9000, allow_inf_nan=False)]


@router.get("")
def search_climbs(
    lat: Annotated[float, Query(ge=-90, le=90)],
    lon: Annotated[float, Query(ge=-180, le=180)],
    low: Annotated[float, Query(ge=1, le=40)],
    high: Annotated[float, Query(ge=2, le=45)],
    radius: Annotated[int, Query()] = 3000,
    min_length: Annotated[int, Query(ge=100, le=3000)] = 200,
    downhill: bool = False,
    online: bool | None = None,
    db: Session = Depends(get_db),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> dict:
    if radius not in service.RADII_M:
        raise HTTPException(status_code=422, detail="Choisis un rayon de 1, 3 ou 5 km.")
    if high <= low:
        raise HTTPException(status_code=422, detail="La pente maximale doit dépasser la pente minimale.")
    return service.search_climbs(
        db,
        athlete_profile_id,
        service.Search(
            center=(lat, lon), radius_m=radius, low=low, high=high,
            min_length=min_length, downhill=downhill, online=online,
        ),
    )


@router.get("/session/{session_id}")
def session_target(
    session_id: UUID,
    db: Session = Depends(get_db),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> dict:
    session = db.scalar(select(TrainingSession).where(
        TrainingSession.id == session_id,
        TrainingSession.athlete_profile_id == athlete_profile_id,
    ))
    target = service.session_target(db, athlete_profile_id, session) if session is not None else None
    if target is None:
        raise HTTPException(status_code=404, detail="Cette séance ne se fait pas sur une pente.")
    return target


class ClimbRouteRequest(BaseModel):
    start: tuple[Latitude, Longitude]
    points: list[tuple[Latitude, Longitude, Elevation]] = Field(min_length=2, max_length=2000)
    name: str = Field(min_length=1, max_length=120)


@router.post("/route")
def climb_route(
    body: ClimbRouteRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> dict:
    del athlete_profile_id  # Rien n'est lu ni écrit : seul le compte connecté peut calculer.
    try:
        return service.route_draft(body.start, list(body.points), body.name.strip() or "Côte")
    except RouteLegError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


class ClimbWorkoutRequest(ClimbRouteRequest):
    session_id: UUID
    # Longueur de la montée telle que la liste l'affiche (le tracé envoyé est simplifié).
    climb_length_m: float | None = Field(default=None, ge=50, le=20000)


@router.post("/workout")
def climb_workout(
    body: ClimbWorkoutRequest,
    db: Session = Depends(get_db),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> dict:
    session = db.scalar(select(TrainingSession).where(
        TrainingSession.id == body.session_id,
        TrainingSession.athlete_profile_id == athlete_profile_id,
    ))
    result = (
        service.session_workout(
            db, athlete_profile_id, session, body.start, list(body.points), body.name.strip() or "Côte",
            climb_m=body.climb_length_m,
        )
        if session is not None else None
    )
    if result is None:
        raise HTTPException(status_code=404, detail="Cette séance ne se fait pas sur une pente.")
    return result


class WarmupRequest(BaseModel):
    minutes: int = Field(ge=5, le=service.MAX_WARMUP_MINUTES)


@router.post("/session/{session_id}/warmup")
def extend_warmup(
    session_id: UUID,
    body: WarmupRequest,
    db: Session = Depends(get_db),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> dict:
    """Allonge l'échauffement pour arriver à la pente ; la montre et Intervals.icu suivent s'ils l'ont déjà."""

    try:
        row = service.extend_warmup(db, athlete_profile_id, session_id, body.minutes)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    watch_message = None
    from opencoach.services.weather_pace import on_watch

    if on_watch(row):
        # Déjà sur la montre : même identifiant, pas de doublon (ou nouvelle copie si COROS refuse : message dans la réponse).
        from opencoach.api.coros import CorosWorkoutPushRequest, push_training_session_to_coros

        try:
            push_training_session_to_coros(session_id, CorosWorkoutPushRequest(), athlete_profile_id=athlete_profile_id, db=db)
            watch_message = "Séance mise à jour sur ta montre."
        except Exception:  # noqa: BLE001
            watch_message = "Échauffement allongé, mais l'envoi à la montre a échoué : renvoie la séance depuis « Options »."
    if row.intervals_external_id:
        from opencoach.api.coaching.dependencies import build_intervals_workout_sync_service
        from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository

        try:
            build_intervals_workout_sync_service(
                db=db, training_session_repository=SqlTrainingSessionRepository(db)
            ).sync_period(athlete_profile_id=athlete_profile_id, start_date=row.date, end_date=row.date, only_sent=True)
        except Exception:  # noqa: BLE001
            watch_message = watch_message or "Échauffement allongé, mais Intervals.icu n'a pas pu être mis à jour."
    return {"warmup_minutes": body.minutes, "duration_minutes": row.duration_minutes, "watch_message": watch_message}
