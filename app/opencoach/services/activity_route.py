"""Sortie déjà faite → fichier GPX complet et parcours de « Mes parcours »."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, ActivityStream, PlannedRoute
from opencoach.planning.activity_track import (
    STREAM_TYPES,
    TrackSample,
    build_activity_gpx,
    build_samples,
    is_on_foot,
    route_track,
)
from opencoach.planning.planned_route import build_gpx, import_route, join_legs, preview
from opencoach.planning.race_course import measure_track

# En dessous, la montre a perdu le GPS une bonne partie de la sortie.
_COMPLETE_SHARE = 0.85


class ActivityRouteError(ValueError):
    """Sortie sans trace GPS exploitable."""


def route_name(activity: Activity) -> str:
    """« Trail du matin – 08/12/2026 » : deux sorties du même nom restent distinctes."""

    day = (activity.start_at_local or activity.start_at).strftime("%d/%m/%Y")
    return f"{(activity.name or 'Sortie').strip()[:100]} – {day}"


def _samples(db: Session, activity: Activity) -> list[TrackSample]:
    streams = dict(
        db.execute(
            select(ActivityStream.stream_type, ActivityStream.data).where(
                ActivityStream.activity_id == activity.id,
                ActivityStream.stream_type.in_(STREAM_TYPES),
            )
        ).tuples().all()
    )
    samples = build_samples(streams, on_foot=is_on_foot(activity.sport_type))
    if not route_track(samples):
        raise ActivityRouteError("Cette sortie n'a pas de trace GPS.")
    return samples


def activity_gpx(db: Session, activity: Activity) -> str:
    return build_activity_gpx(
        route_name(activity),
        _samples(db, activity),
        start_at=activity.start_at,
        sport_type=activity.sport_type,
    )


def save_activity_route(db: Session, activity: Activity) -> tuple[PlannedRoute, bool]:
    """Range la sortie dans « Mes parcours », une seule fois ; vrai si elle vient d'être ajoutée."""

    existing = db.scalar(
        select(PlannedRoute).where(
            PlannedRoute.athlete_profile_id == activity.athlete_profile_id,
            PlannedRoute.activity_id == activity.id,
        )
    )
    if existing is not None:
        return existing, False

    name = route_name(activity)
    # Même traitement qu'un GPX ouvert dans Navigation : modifiable tronçon par tronçon.
    imported = import_route(build_gpx(name, route_track(_samples(db, activity)), []).encode())
    track = join_legs(imported.legs)
    distance_km, gain, loss = measure_track(track)
    route = PlannedRoute(
        athlete_profile_id=activity.athlete_profile_id,
        activity_id=activity.id,
        name=name,
        distance_km=distance_km,
        elevation_gain_m=gain,
        elevation_loss_m=loss,
        anchors=[list(anchor) for anchor in imported.anchors],
        legs=[{"mode": "import", "points": [list(point) for point in leg]} for leg in imported.legs],
        waypoints=[],
        preview=preview(track),
    )
    db.add(route)
    db.commit()
    return route, True


def is_complete(route: PlannedRoute, activity: Activity) -> bool:
    """Faux si la trace est nettement plus courte que la sortie (GPS perdu)."""

    return not activity.distance_m or route.distance_km * 1000 >= _COMPLETE_SHARE * activity.distance_m
