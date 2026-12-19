"""Parcours associé à une séance : le voir, le changer, le retirer."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.services.session_route import (
    SessionRouteError,
    attach_route,
    detach_route,
    session_route,
)

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])


class SessionRouteResponse(BaseModel):
    route_id: UUID
    name: str
    distance_km: float
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    track: list[tuple[float, float, float | None]]
    sent_to_coros: bool


class AttachRouteRequest(BaseModel):
    route_id: UUID


@router.get("/{session_id}/route", response_model=SessionRouteResponse | None)
def get_session_route(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionRouteResponse | None:
    try:
        found = session_route(db, athlete_profile_id, session_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    if found is None:
        return None
    route = found.route
    return SessionRouteResponse(
        route_id=route.id,
        name=route.name,
        distance_km=route.distance_km,
        elevation_gain_m=route.elevation_gain_m,
        elevation_loss_m=route.elevation_loss_m,
        track=found.track,
        sent_to_coros=found.sent_to_coros,
    )


@router.put("/{session_id}/route", status_code=204)
def put_session_route(
    session_id: UUID,
    payload: AttachRouteRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    try:
        attach_route(db, athlete_profile_id, session_id, payload.route_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except SessionRouteError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return Response(status_code=204)


@router.delete("/{session_id}/route", status_code=204)
def delete_session_route(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    try:
        detach_route(db, athlete_profile_id, session_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return Response(status_code=204)
