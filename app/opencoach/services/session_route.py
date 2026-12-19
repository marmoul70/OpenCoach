"""Parcours associé à une séance (page Navigation → page d'une séance).

Le parcours se voit sur la page de la séance et part dans « Parcours » de
l'application COROS la veille, avec la séance (rappel du soir). COROS refuse
un doublon : l'empreinte du GPX déjà envoyé est gardée sur le parcours, il
n'est renvoyé que s'il a changé.
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass
from typing import Any, Callable
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from opencoach.database.models import PlannedRoute
from opencoach.database.models import TrainingSession as TrainingSessionModel
from opencoach.planning.planned_route import build_gpx, join_legs

logger = logging.getLogger(__name__)

# Points envoyés à la carte de la séance : le tracé reste fidèle et léger.
MAP_POINTS = 1500


class SessionRouteError(Exception):
    """Message prêt à montrer à l'athlète."""


@dataclass(frozen=True, slots=True)
class SessionRoute:
    route: PlannedRoute
    track: list[tuple[float, float, float | None]]
    sent_to_coros: bool


def route_gpx(route: PlannedRoute) -> str:
    track = join_legs([[tuple(point) for point in leg["points"]] for leg in route.legs])
    return build_gpx(route.name, track, route.waypoints)


def gpx_hash(gpx: str) -> str:
    return hashlib.sha256(gpx.encode("utf-8")).hexdigest()


def _session(db: Session, athlete_profile_id: UUID, session_id: UUID) -> TrainingSessionModel:
    session = db.scalar(
        select(TrainingSessionModel).where(
            TrainingSessionModel.id == session_id,
            TrainingSessionModel.athlete_profile_id == athlete_profile_id,
        )
    )
    if session is None:
        raise LookupError("Séance introuvable.")
    return session


def _route(db: Session, athlete_profile_id: UUID, route_id: UUID | None) -> PlannedRoute | None:
    if route_id is None:
        return None
    return db.scalar(
        select(PlannedRoute).where(
            PlannedRoute.id == route_id,
            PlannedRoute.athlete_profile_id == athlete_profile_id,
        )
    )


def _thin(track: list, limit: int) -> list:
    if len(track) <= limit:
        return track
    step = (len(track) - 1) / (limit - 1)
    return [track[round(index * step)] for index in range(limit)]


def session_route(db: Session, athlete_profile_id: UUID, session_id: UUID) -> SessionRoute | None:
    session = _session(db, athlete_profile_id, session_id)
    route = _route(db, athlete_profile_id, session.planned_route_id)
    if route is None:
        return None
    track = join_legs([[tuple(point) for point in leg["points"]] for leg in route.legs])
    return SessionRoute(
        route=route,
        track=_thin([(point[0], point[1], point[2] if len(point) > 2 else None) for point in track], MAP_POINTS),
        sent_to_coros=route.coros_sent_hash == gpx_hash(route_gpx(route)),
    )


def attach_route(db: Session, athlete_profile_id: UUID, session_id: UUID, route_id: UUID) -> None:
    session = _session(db, athlete_profile_id, session_id)
    route = _route(db, athlete_profile_id, route_id)
    if route is None:
        raise LookupError("Parcours introuvable.")
    if sum(len(leg["points"]) for leg in route.legs) < 2:
        raise SessionRouteError("Le parcours est vide.")
    session.planned_route_id = route.id
    db.commit()


def detach_route(db: Session, athlete_profile_id: UUID, session_id: UUID) -> None:
    _session(db, athlete_profile_id, session_id).planned_route_id = None
    db.commit()


def forget_route(db: Session, athlete_profile_id: UUID, route_id: UUID) -> None:
    """Parcours supprimé : les séances qui l'utilisaient n'en ont plus."""

    db.execute(
        update(TrainingSessionModel)
        .where(
            TrainingSessionModel.athlete_profile_id == athlete_profile_id,
            TrainingSessionModel.planned_route_id == route_id,
        )
        .values(planned_route_id=None)
    )


def send_route(
    db: Session,
    athlete_profile_id: UUID,
    route: PlannedRoute,
    *,
    client_factory: Callable[[str], Any] | None = None,
) -> bool:
    """Range le parcours dans COROS s'il n'y est pas déjà ; vrai s'il vient de partir.

    Un refus pour doublon veut dire qu'il y est déjà : on le note sans erreur.
    """

    from opencoach.services.coros_routes import DuplicateRouteError, send_route_to_coros

    gpx = route_gpx(route)
    fingerprint = gpx_hash(gpx)
    if route.coros_sent_hash == fingerprint:
        return False
    try:
        send_route_to_coros(db, athlete_profile_id, name=route.name, gpx=gpx, client_factory=client_factory)
    except DuplicateRouteError:
        route.coros_sent_hash = fingerprint
        db.commit()
        return False
    route.coros_sent_hash = fingerprint
    db.commit()
    return True


def send_session_route(
    db: Session,
    athlete_profile_id: UUID,
    session_id: UUID,
    *,
    client_factory: Callable[[str], Any] | None = None,
) -> str | None:
    """Rappel du soir : phrase pour la notification, ou None sans parcours."""

    from opencoach.services.coros_routes import CorosRouteError

    session = _session(db, athlete_profile_id, session_id)
    route = _route(db, athlete_profile_id, session.planned_route_id)
    if route is None:
        return None
    try:
        if send_route(db, athlete_profile_id, route, client_factory=client_factory):
            return f"Parcours « {route.name} » envoyé dans COROS."
        return f"Parcours « {route.name} » déjà dans COROS."
    except CorosRouteError as error:
        logger.warning("Parcours de la séance %s non envoyé à COROS : %s", session_id, error)
        return f"Parcours non envoyé : {error}"
