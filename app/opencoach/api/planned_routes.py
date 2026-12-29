"""Page Navigation : dessiner, importer, modifier et exporter un parcours."""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session, load_only

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile, PlannedRoute
from opencoach.database.session import get_db
from opencoach.integrations.route_planner import RouteLegError, routed_leg, search_places, straight_leg
from opencoach.planning.planned_route import TrackPoint, gpx_file_name, import_route, join_legs, preview, split_track
from opencoach.planning.race_course import MAX_GPX_BYTES, GpxError, measure_track
from opencoach.services.route_suggestions import (
    MAX_DISTANCE_KM,
    MIN_DISTANCE_KM,
    SuggestionJob,
    get_job,
    load_outing_pace,
    start_job,
    upcoming_targets,
)

router = APIRouter(prefix="/api/routes", tags=["routes"])

_MAX_POINTS = 100_000
# Points déplaçables d'une boucle proposée : peu, pour la modifier facilement.
_SUGGESTION_ANCHORS = 12

Latitude = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
Elevation = Annotated[float, Field(ge=-500, le=9000, allow_inf_nan=False)]
LegMode = Literal["trail", "road", "straight", "import"]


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
    mode: Literal["trail", "road", "straight"] = "trail",
    _: UUID = Depends(get_current_athlete_profile_id),
) -> LegResponse:
    """Trace entre deux points, par les chemins, la route ou en ligne droite."""

    ends = _position(start), _position(end)
    try:
        points = straight_leg(*ends) if mode == "straight" else routed_leg(*ends, surface=mode)
        return LegResponse(points=points)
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
    # Lecture du fichier et écriture hors de la boucle du serveur : les autres
    # requêtes (de tous les athlètes) restent servies pendant ce calcul.
    def _work():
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

    return await run_in_threadpool(_work)


# --- Boucles proposées ------------------------------------------------------


class PlaceResponse(BaseModel):
    label: str
    latitude: float
    longitude: float


class SessionTargetResponse(BaseModel):
    session_id: UUID
    date: date
    title: str
    duration_minutes: int
    distance_km: float
    elevation_gain_m: int
    elevation_planned: bool


class SuggestionRequest(BaseModel):
    start: tuple[Latitude, Longitude]
    distance_km: float = Field(ge=MIN_DISTANCE_KM, le=MAX_DISTANCE_KM, allow_inf_nan=False)
    elevation_gain_m: float = Field(ge=0, le=5000, allow_inf_nan=False)
    tolerance_percent: Literal[10, 15, 20] = 15
    surface: Literal["trail", "road"] = "trail"


class SuggestionResponse(BaseModel):
    distance_km: float
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    estimated_minutes: int
    paved_percent: int | None
    within_tolerance: bool
    preview: list[tuple[float, float]]
    anchors: list[tuple[float, float]]
    legs: list[RouteLeg]


class SuggestionJobResponse(BaseModel):
    id: UUID
    distance_km: float
    elevation_gain_m: float
    tolerance_percent: int
    surface: Literal["trail", "road"]
    done: bool
    percent: int
    problem: str | None
    suggestions: list[SuggestionResponse]


def _suggestion_response(track: list[TrackPoint], surface: LegMode, **values: object) -> SuggestionResponse:
    anchors, legs = split_track(track, max_anchors=_SUGGESTION_ANCHORS)
    return SuggestionResponse(
        preview=preview(track),
        anchors=anchors,
        legs=[RouteLeg(mode=surface, points=leg) for leg in legs],
        **values,
    )


def _job_response(job: SuggestionJob) -> SuggestionJobResponse:
    done = job.done
    return SuggestionJobResponse(
        id=job.id,
        distance_km=job.distance_km,
        elevation_gain_m=job.elevation_gain_m,
        tolerance_percent=round(job.tolerance * 100),
        surface=job.surface,
        done=done,
        percent=100 if done else round(100 * job.step / job.total),
        problem=job.problem,
        suggestions=[
            _suggestion_response(
                item.track,
                job.surface,
                distance_km=item.distance_km,
                elevation_gain_m=item.elevation_gain_m,
                elevation_loss_m=item.elevation_loss_m,
                estimated_minutes=job.pace.minutes(item.distance_km, item.elevation_gain_m),
                paved_percent=None if item.paved_share is None else round(item.paved_share * 100),
                within_tolerance=item.within,
            )
            for item in job.suggestions
        ],
    )


@router.get("/places", response_model=list[PlaceResponse])
def get_places(
    q: str = Query(min_length=3, max_length=150),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[PlaceResponse]:
    """Adresses et lieux, les plus proches de la ville de l'athlète d'abord."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    near = None
    if profile is not None and profile.latitude is not None and profile.longitude is not None:
        near = (profile.latitude, profile.longitude)
    try:
        places = search_places(q.strip(), near=near)
    except RouteLegError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return [PlaceResponse(label=label, latitude=latitude, longitude=longitude) for label, latitude, longitude in places]


@router.get("/session-targets", response_model=list[SessionTargetResponse])
def get_session_targets(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[SessionTargetResponse]:
    """Distance et D+ à viser pour les séances de course à venir."""

    today = date.today()
    pace = load_outing_pace(db, athlete_profile_id=athlete_profile_id, today=today)
    return [
        SessionTargetResponse.model_validate(target, from_attributes=True)
        for target in upcoming_targets(db, athlete_profile_id=athlete_profile_id, pace=pace, today=today)
    ]


@router.post("/suggestions", response_model=SuggestionJobResponse, status_code=202)
def create_suggestions(
    request: SuggestionRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SuggestionJobResponse:
    """Lance la recherche de boucles ; l'écran suit son avancement."""

    return _job_response(
        start_job(
            athlete_profile_id=athlete_profile_id,
            start=request.start,
            distance_km=request.distance_km,
            elevation_gain_m=request.elevation_gain_m,
            tolerance=request.tolerance_percent / 100,
            surface=request.surface,
            pace=load_outing_pace(db, athlete_profile_id=athlete_profile_id, today=date.today()),
        )
    )


@router.get("/suggestions/{job_id}", response_model=SuggestionJobResponse)
def get_suggestions(
    job_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
) -> SuggestionJobResponse:
    job = get_job(job_id, athlete_profile_id=athlete_profile_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Cette recherche n'est plus disponible : relance-la.")
    return _job_response(job)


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
    from opencoach.services.session_route import forget_route

    db.delete(_load(db, athlete_profile_id, route_id))
    forget_route(db, athlete_profile_id, route_id)
    db.commit()
    return Response(status_code=204)


@router.get("/{route_id}/gpx")
def export_gpx(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    route = _load(db, athlete_profile_id, route_id)
    return Response(
        content=_route_gpx(route),
        media_type="application/gpx+xml",
        headers={"Content-Disposition": f'attachment; filename="{gpx_file_name(route.name)}"'},
    )


def _route_gpx(route: PlannedRoute) -> str:
    from opencoach.services.session_route import route_gpx

    return route_gpx(route)


@router.post("/{route_id}/coros", status_code=204)
def send_route_to_watch(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    """Range le parcours dans « Parcours » de l'application COROS."""

    from opencoach.services.coros_routes import CorosRouteError, DuplicateRouteError, send_route_to_coros
    from opencoach.services.session_route import gpx_hash

    route = _load(db, athlete_profile_id, route_id)
    if sum(len(leg["points"]) for leg in route.legs) < 2:
        raise HTTPException(status_code=422, detail="Le parcours est vide.")
    gpx = _route_gpx(route)
    try:
        send_route_to_coros(db, athlete_profile_id, name=route.name, gpx=gpx)
    except DuplicateRouteError as error:
        # Déjà dans COROS : la veille d'une séance, il ne sera pas renvoyé.
        route.coros_sent_hash = gpx_hash(gpx)
        db.commit()
        raise HTTPException(status_code=409, detail=str(error)) from error
    except CorosRouteError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    route.coros_sent_hash = gpx_hash(gpx)
    db.commit()
    return Response(status_code=204)

