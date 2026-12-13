"""Page Navigation : dessiner, importer, modifier et exporter un parcours."""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session, load_only

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import PlannedRoute
from opencoach.database.session import get_db
from opencoach.integrations.route_planner import RouteLegError, straight_leg, trail_leg
from opencoach.planning.planned_route import build_gpx, import_route, join_legs, preview
from opencoach.planning.race_course import MAX_GPX_BYTES, GpxError, measure_track

router = APIRouter(prefix="/api/routes", tags=["routes"])

_MAX_POINTS = 100_000

Latitude = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
Elevation = Annotated[float, Field(ge=-500, le=9000, allow_inf_nan=False)]
LegMode = Literal["trail", "straight", "import"]


class RouteLeg(BaseModel):
    mode: LegMode
    points: list[tuple[Latitude, Longitude, Elevation | None]] = Field(min_length=2)


class RouteWaypoint(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    latitude: Latitude
    longitude: Longitude


class RouteDraft(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    anchors: list[tuple[Latitude, Longitude]] = Field(min_length=2, max_length=500)
    legs: list[RouteLeg] = Field(min_length=1, max_length=499)
    waypoints: list[RouteWaypoint] = Field(default_factory=list, max_length=300)

    @model_validator(mode="after")
    def _consistent(self) -> RouteDraft:
        self.name = self.name.strip()
        if not self.name:
            raise ValueError("Donne un nom au parcours.")
        if len(self.legs) != len(self.anchors) - 1:
            raise ValueError("Chaque tronçon relie deux points.")
        if sum(len(leg.points) for leg in self.legs) > _MAX_POINTS:
            raise ValueError("Le parcours est trop long.")
        return self


class RouteSummary(BaseModel):
    id: UUID
    name: str
    distance_km: float
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    preview: list[tuple[float, float]]
    updated_at: datetime


class RouteResponse(RouteSummary):
    anchors: list[tuple[float, float]]
    legs: list[RouteLeg]
    waypoints: list[RouteWaypoint]


class LegResponse(BaseModel):
    """Sans chemin possible, ``points`` est vide et ``problem`` dit pourquoi."""

    points: list[tuple[float, float, float | None]]
    problem: str | None = None


def _load(db: Session, athlete_profile_id: UUID, route_id: UUID) -> PlannedRoute:
    route = db.scalar(
        select(PlannedRoute).where(
            PlannedRoute.id == route_id,
            PlannedRoute.athlete_profile_id == athlete_profile_id,
        )
    )
    if route is None:
        raise HTTPException(status_code=404, detail="Parcours introuvable.")
    return route


def _apply(route: PlannedRoute, draft: RouteDraft) -> None:
    track = join_legs([leg.points for leg in draft.legs])
    if len(track) < 2:
        raise HTTPException(status_code=422, detail="Le parcours est trop court.")
    route.name = draft.name
    route.distance_km, route.elevation_gain_m, route.elevation_loss_m = measure_track(track)
    route.anchors = [list(anchor) for anchor in draft.anchors]
    route.legs = [leg.model_dump(mode="json") for leg in draft.legs]
    route.waypoints = [waypoint.model_dump() for waypoint in draft.waypoints]
    route.preview = preview(track)


def _position(value: str) -> tuple[float, float]:
    try:
        latitude, longitude = (round(float(part), 6) for part in value.split(","))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Point illisible.") from exc
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="Point hors de la carte.")
    return latitude, longitude


@router.get("/leg", response_model=LegResponse)
def get_leg(
    start: str = Query(max_length=60, description="latitude,longitude"),
    end: str = Query(max_length=60, description="latitude,longitude"),
    mode: Literal["trail", "straight"] = "trail",
    _: UUID = Depends(get_current_athlete_profile_id),
) -> LegResponse:
    """Trace entre deux points, par les chemins ou en ligne droite."""

    compute = trail_leg if mode == "trail" else straight_leg
    try:
        return LegResponse(points=compute(_position(start), _position(end)))
    except RouteLegError as exc:
        return LegResponse(points=[], problem=str(exc))


@router.post("/import", response_model=RouteDraft)
async def import_gpx(
    request: Request,
    _: UUID = Depends(get_current_athlete_profile_id),
) -> RouteDraft:
    """Lit un GPX et le rend modifiable ; rien n'est enregistré."""

    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_GPX_BYTES:
            raise HTTPException(status_code=413, detail="Le fichier dépasse 15 Mo.")
    try:
        imported = import_route(bytes(data))
    except GpxError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if sum(len(leg) for leg in imported.legs) > _MAX_POINTS:
        raise HTTPException(status_code=422, detail="Le parcours est trop long.")
    return RouteDraft(
        name=(imported.name or "").strip()[:120] or "Parcours importé",
        anchors=imported.anchors,
        legs=[RouteLeg(mode="import", points=leg) for leg in imported.legs],
        waypoints=[
            RouteWaypoint(name=item.name, latitude=item.latitude, longitude=item.longitude)
            for item in imported.waypoints[:300]
            if item.name
        ],
    )


@router.get("", response_model=list[RouteSummary])
def list_routes(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[RouteSummary]:
    routes = db.scalars(
        select(PlannedRoute)
        .options(
            load_only(
                PlannedRoute.name,
                PlannedRoute.distance_km,
                PlannedRoute.elevation_gain_m,
                PlannedRoute.elevation_loss_m,
                PlannedRoute.preview,
                PlannedRoute.updated_at,
            )
        )
        .where(PlannedRoute.athlete_profile_id == athlete_profile_id)
        .order_by(PlannedRoute.updated_at.desc())
    )
    return [RouteSummary.model_validate(route, from_attributes=True) for route in routes]


@router.post("", response_model=RouteResponse, status_code=201)
def create_route(
    draft: RouteDraft,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> RouteResponse:
    route = PlannedRoute(athlete_profile_id=athlete_profile_id)
    _apply(route, draft)
    db.add(route)
    db.commit()
    return RouteResponse.model_validate(route, from_attributes=True)


@router.get("/{route_id}", response_model=RouteResponse)
def get_route(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> RouteResponse:
    return RouteResponse.model_validate(_load(db, athlete_profile_id, route_id), from_attributes=True)


@router.put("/{route_id}", response_model=RouteResponse)
def update_route(
    route_id: UUID,
    draft: RouteDraft,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> RouteResponse:
    route = _load(db, athlete_profile_id, route_id)
    _apply(route, draft)
    db.commit()
    return RouteResponse.model_validate(route, from_attributes=True)


@router.delete("/{route_id}", status_code=204)
def delete_route(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    db.delete(_load(db, athlete_profile_id, route_id))
    db.commit()
    return Response(status_code=204)


@router.get("/{route_id}/gpx")
def export_gpx(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    route = _load(db, athlete_profile_id, route_id)
    track = join_legs([[tuple(point) for point in leg["points"]] for leg in route.legs])
    ascii_name = unicodedata.normalize("NFKD", route.name).encode("ascii", "ignore").decode()
    file_name = re.sub(r"[^A-Za-z0-9]+", "-", ascii_name).strip("-").lower() or "parcours"
    return Response(
        content=build_gpx(route.name, track, route.waypoints),
        media_type="application/gpx+xml",
        headers={"Content-Disposition": f'attachment; filename="{file_name}.gpx"'},
    )
