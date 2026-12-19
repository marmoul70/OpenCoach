"""Partager un parcours : lien public avec la carte et le GPX à télécharger."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import PlannedRoute
from opencoach.database.session import get_db
from opencoach.planning.planned_route import build_gpx, gpx_file_name, join_legs
from opencoach.planning.route_share_page import build_share_page
from opencoach.security import SecretCipherError
from opencoach.services.route_shares import (
    MAX_IMAGE_BYTES,
    ShareImageError,
    current_share_path,
    delete_share,
    find_share,
    share_route,
)

router = APIRouter(tags=["route-shares"])

_PUBLIC_HEADERS = {"X-Robots-Tag": "noindex", "Cache-Control": "private, max-age=300"}


def _route(db: Session, athlete_profile_id: UUID, route_id: UUID) -> PlannedRoute:
    route = db.scalar(
        select(PlannedRoute).where(PlannedRoute.id == route_id, PlannedRoute.athlete_profile_id == athlete_profile_id)
    )
    if route is None:
        raise HTTPException(status_code=404, detail="Parcours introuvable.")
    return route


@router.get("/api/routes/{route_id}/share")
def get_share(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    return {"path": current_share_path(db, _route(db, athlete_profile_id, route_id))}


@router.put("/api/routes/{route_id}/share")
async def put_share(
    route_id: UUID,
    request: Request,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Reçoit la carte dessinée (PNG) et rend le chemin du lien public."""

    route = _route(db, athlete_profile_id, route_id)
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=413, detail="L’image de la carte est trop lourde.")
    try:
        return {"path": share_route(db, route, bytes(data))}
    except ShareImageError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except SecretCipherError:
        raise HTTPException(status_code=503, detail="Clé de chiffrement OpenCoach absente.") from None


@router.delete("/api/routes/{route_id}/share", status_code=204)
def remove_share(
    route_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    """Le lien cesse de fonctionner."""

    delete_share(db, _route(db, athlete_profile_id, route_id))
    return Response(status_code=204)


def _found(db: Session, token: str):
    found = find_share(db, token)
    if found is None:
        raise HTTPException(status_code=404, detail="Ce lien de parcours n’existe plus.")
    return found


def _origin(request: Request) -> str:
    scheme = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip()
    host = request.headers.get("host", request.url.netloc)
    return f"{scheme}://{host}"


@router.get("/api/share/routes/{token}", response_class=HTMLResponse)
def shared_page(token: str, request: Request, db: Session = Depends(get_db)) -> HTMLResponse:
    """Page publique (jeton secret dans l'adresse) : carte, chiffres, GPX."""

    share, route = _found(db, token)
    page = f"{_origin(request)}/api/share/routes/{token}"
    html = build_share_page(
        name=route.name,
        distance_km=route.distance_km,
        gain_m=route.elevation_gain_m,
        page_url=page,
        image_url=f"{page}/card.png?v={int(share.updated_at.timestamp())}",
        gpx_url=f"{page}/gpx",
    )
    return HTMLResponse(html, headers=_PUBLIC_HEADERS)


@router.get("/api/share/routes/{token}/card.png")
def shared_image(token: str, db: Session = Depends(get_db)) -> Response:
    share, _ = _found(db, token)
    return Response(content=share.image, media_type="image/png", headers=_PUBLIC_HEADERS)


@router.get("/api/share/routes/{token}/gpx")
def shared_gpx(token: str, db: Session = Depends(get_db)) -> Response:
    _, route = _found(db, token)
    track = join_legs([[tuple(point) for point in leg["points"]] for leg in route.legs])
    return Response(
        content=build_gpx(route.name, track, route.waypoints),
        media_type="application/gpx+xml",
        headers={**_PUBLIC_HEADERS, "Content-Disposition": f'attachment; filename="{gpx_file_name(route.name)}"'},
    )
