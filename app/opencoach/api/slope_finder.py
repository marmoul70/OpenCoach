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
    watch = _sync_session(db, athlete_profile_id, row)
    watch_message = watch["text"] if watch else None
    return {"warmup_minutes": body.minutes, "duration_minutes": row.duration_minutes, "watch_message": watch_message}


def _step(key: str, status: str, text: str) -> dict:
    """Une étape de la validation : ok, skipped (rien à faire maintenant) ou error."""

    return {"key": key, "status": status, "text": text}


def _sync_session(db: Session, athlete_profile_id: UUID, row: TrainingSession) -> dict | None:
    """Séance changée : la montre et Intervals.icu suivent s'ils l'ont déjà. None si aucun des deux ne l'a."""

    from opencoach.services.weather_pace import on_watch

    step = None
    if on_watch(row):
        # Déjà sur la montre : même identifiant, pas de doublon.
        from opencoach.api.coros import CorosWorkoutPushRequest, push_training_session_to_coros

        try:
            push_training_session_to_coros(row.id, CorosWorkoutPushRequest(), athlete_profile_id=athlete_profile_id, db=db)
            step = _step("watch", "ok", "Séance mise à jour sur ta montre")
        except Exception:  # noqa: BLE001
            step = _step("watch", "error", "La montre n'a pas pu être mise à jour : renvoie la séance depuis « Options ».")
    if row.intervals_external_id:
        from opencoach.api.coaching.dependencies import build_intervals_workout_sync_service
        from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository

        try:
            build_intervals_workout_sync_service(
                db=db, training_session_repository=SqlTrainingSessionRepository(db)
            ).sync_period(athlete_profile_id=athlete_profile_id, start_date=row.date, end_date=row.date, only_sent=True)
            step = step or _step("watch", "ok", "Séance mise à jour sur Intervals.icu")
        except Exception:  # noqa: BLE001
            if step is None or step["status"] == "ok":
                step = _step("watch", "error", "Intervals.icu n'a pas pu être mis à jour : renvoie la séance depuis « Options ».")
    return step


class ApplyWorkoutRequest(ClimbRouteRequest):
    climb_length_m: float | None = Field(default=None, ge=50, le=20000)
    # Échauffement à poser d'abord (côte trop loin) ; absent = séance inchangée.
    warmup_minutes: int | None = Field(default=None, ge=5, le=service.MAX_WARMUP_MINUTES)


@router.post("/session/{session_id}/apply")
def apply_workout(
    session_id: UUID,
    body: ApplyWorkoutRequest,
    db: Session = Depends(get_db),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> dict:
    """Une seule action : échauffement allongé si besoin, séance renvoyée à la montre si elle l'a déjà,
    parcours enregistré et associé à la séance, puis envoyé dans COROS si la séance y est déjà
    (sinon il part avec elle la veille à 20 h). Chaque étape est rendue avec son état."""

    from opencoach.api.planned_routes import RouteDraft
    from opencoach.api.planned_routes import _apply as fill_route
    from opencoach.database.models import PlannedRoute
    from opencoach.services import session_route
    from opencoach.services.coros_activity_details import coros_access_token
    from opencoach.services.weather_pace import on_watch

    row = db.scalar(select(TrainingSession).where(
        TrainingSession.id == session_id,
        TrainingSession.athlete_profile_id == athlete_profile_id,
    ))
    if row is None or service.session_target(db, athlete_profile_id, row) is None:
        raise HTTPException(status_code=404, detail="Cette séance ne se fait pas sur une pente.")
    if row.status != "planned":
        raise HTTPException(status_code=422, detail="Cette séance n'est plus à faire.")
    steps: list[dict] = []
    current_warmup = service.warmup_minutes(row)
    if body.warmup_minutes is not None and current_warmup is not None and current_warmup >= body.warmup_minutes:
        # Déjà allongé (nouvel essai après un échec) : rien à refaire, mais la montre est
        # renvoyée au cas où le premier envoi aurait échoué (même identifiant, sans doublon).
        steps.append(_step("warmup", "ok", f"Échauffement déjà à {current_warmup} min"))
    elif body.warmup_minutes is not None:
        try:
            row = service.extend_warmup(db, athlete_profile_id, session_id, body.warmup_minutes)
        except (LookupError, ValueError) as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        steps.append(_step("warmup", "ok", f"Échauffement allongé à {body.warmup_minutes} min"))
    if body.warmup_minutes is not None:
        watch = _sync_session(db, athlete_profile_id, row)
        if watch:
            steps.append(watch)
    if not any(step["key"] == "watch" for step in steps):
        if on_watch(row):
            steps.append(_step("watch", "ok", "Séance déjà sur ta montre"))
        elif coros_access_token(db, athlete_profile_id):
            steps.append(_step("watch", "skipped", "Séance envoyée sur ta montre la veille à 20 h"))
    # Parcours refait avec la séance telle qu'elle est maintenant (échauffement compris).
    saved_id = None
    try:
        result = service.session_workout(
            db, athlete_profile_id, row, body.start, list(body.points), body.name.strip() or "Côte",
            climb_m=body.climb_length_m,
        )
        if result is None:
            raise ValueError("séance sans pente")
        route = PlannedRoute(athlete_profile_id=athlete_profile_id)
        fill_route(route, RouteDraft.model_validate(result["draft"]))
        db.add(route)
        db.commit()
        saved_id = route.id
        session_route.attach_route(db, athlete_profile_id, session_id, route.id)
    except Exception:  # noqa: BLE001
        db.rollback()
        # Parcours déjà enregistré mais pas associé : on ne laisse pas un parcours orphelin.
        if saved_id is not None:
            db.query(PlannedRoute).filter(
                PlannedRoute.id == saved_id, PlannedRoute.athlete_profile_id == athlete_profile_id,
            ).delete()
            db.commit()
        steps.append(_step("route", "error", "Le parcours n'a pas pu être créé : réessaie depuis la côte choisie."))
        return {"ok": False, "route_id": None, "duration_minutes": row.duration_minutes, "steps": steps}
    steps.append(_step("route", "ok", "Parcours enregistré et associé à ta séance"))
    if coros_access_token(db, athlete_profile_id):
        if on_watch(row):
            sentence = session_route.send_session_route(db, athlete_profile_id, session_id) or ""
            failed = sentence.startswith("Parcours non envoyé")
            steps.append(_step("gpx", "error" if failed else "ok", sentence if failed else "Parcours envoyé dans COROS"))
        else:
            steps.append(_step("gpx", "skipped", "Parcours envoyé dans COROS avec la séance, la veille à 20 h"))
    return {
        "ok": all(step["status"] != "error" for step in steps),
        "route_id": str(route.id),
        "duration_minutes": row.duration_minutes,
        "steps": steps,
    }
