"""Mesures d'endurance des sorties longues : calcul, température, lecture.

Le calcul lit les flux d'une sortie une seule fois. La température vient
d'Open-Meteo (celle de la montre, au poignet, est trop haute) et n'est
demandée que par la tâche planifiée, jamais pendant un affichage.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import and_, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from opencoach.coaching.endurance import (
    LONG_RUN_SECONDS,
    EnduranceOuting,
    EnduranceSummary,
    summarize_endurance,
)
from opencoach.database.models import Activity, ActivityDurability, AthleteProfile
from opencoach.database.models.activity_detail import ActivityStream
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.models.activity_detail import normalize_stream_number
from opencoach.training.durability import METHOD_VERSION, measure_drift
from opencoach.weather.activity_weather import ActivityWeatherError, activity_weather

# En extérieur seulement : sur tapis, la vitesse n'est pas fiable.
OUTDOOR_RUNNING = frozenset({"Run", "TrailRun", "Course extérieure", "Trail", "Piste"})
_HISTORY_DAYS = 730
_WEATHER_PER_RUN = 10
_STREAMS = ("time", "heartrate", "distance", "velocity_smooth", "altitude", "grade_adjusted_speed")


def refresh_endurance(db: Session, athlete_profile_id: UUID) -> int:
    """Mesure les sorties longues qui ne le sont pas encore (et valide)."""

    has_stream = [
        select(ActivityStream.id)
        .where(ActivityStream.activity_id == Activity.id, ActivityStream.stream_type == name)
        .exists()
        for name in ("time", "heartrate")
    ]
    pending = db.scalars(
        select(Activity)
        .outerjoin(
            ActivityDurability,
            and_(
                ActivityDurability.activity_id == Activity.id,
                ActivityDurability.method_version == METHOD_VERSION,
            ),
        )
        .where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.sport_type.in_(OUTDOOR_RUNNING),
            Activity.moving_time_seconds >= LONG_RUN_SECONDS,
            Activity.start_at >= _now() - timedelta(days=_HISTORY_DAYS),
            ActivityDurability.activity_id.is_(None),
            *has_stream,
        )
    ).all()
    measures = [(activity.id, _measure(db, activity)) for activity in pending]
    for activity_id, drift in measures:
        values = {"drift_percent": drift, "method_version": METHOD_VERSION}
        # Deux affichages simultanés peuvent mesurer la même sortie.
        db.execute(
            insert(ActivityDurability)
            .values(activity_id=activity_id, **values)
            .on_conflict_do_update(index_elements=["activity_id"], set_=values)
        )
    if measures:
        db.commit()
    return len(measures)


def _measure(db: Session, activity: Activity) -> float | None:
    streams = {
        kind: [normalize_stream_number(value) for value in data or ()]
        for kind, data in db.execute(
            select(ActivityStream.stream_type, ActivityStream.data).where(
                ActivityStream.activity_id == activity.id,
                ActivityStream.stream_type.in_(_STREAMS),
            )
        )
    }
    kilometers = (activity.distance_m or 0) / 1000
    return measure_drift(
        time_s=streams.get("time", ()),
        heart_rate=streams.get("heartrate", ()),
        distance_m=streams.get("distance", ()),
        speed_mps=streams.get("velocity_smooth", ()),
        altitude_m=streams.get("altitude", ()),
        adjusted_speed_mps=streams.get("grade_adjusted_speed", ()),
        climb_per_km=(
            activity.elevation_gain_m / kilometers
            if activity.elevation_gain_m and kilometers >= 1
            else None
        ),
    )


def load_endurance_outings(
    db: Session,
    athlete_profile_id: UUID,
    *,
    today: date,
    before: datetime | None = None,
) -> list[EnduranceOuting]:
    """Sorties longues mesurées, de la plus ancienne à la plus récente.

    ``before`` ne garde que les sorties parties avant cet instant.
    """

    conditions = [Activity.start_at < before.replace(tzinfo=None)] if before is not None else []
    rows = db.execute(
        select(Activity, ActivityDurability)
        .join(ActivityDurability, ActivityDurability.activity_id == Activity.id)
        .where(
            Activity.athlete_profile_id == athlete_profile_id,
            ActivityDurability.drift_percent.is_not(None),
            Activity.start_at >= datetime.combine(today - timedelta(days=_HISTORY_DAYS), datetime.min.time()),
            *conditions,
        )
        .order_by(Activity.start_at)
    ).all()
    measures = {activity.id: measure for activity, measure in rows}
    return [
        EnduranceOuting(
            activity_id=activity.id,
            day=(activity.start_at_local or activity.start_at).date(),
            minutes=round((activity.moving_time_seconds or 0) / 60),
            drift_percent=measures[activity.id].drift_percent,
            temperature_c=measures[activity.id].temperature_c,
        )
        for activity in deduplicate_activities([activity for activity, _ in rows])
    ]


def load_endurance_summary(db: Session, athlete_profile_id: UUID, *, today: date) -> EnduranceSummary | None:
    return summarize_endurance(load_endurance_outings(db, athlete_profile_id, today=today), today=today)


def outing_temperature(db: Session, activity_id: UUID) -> float | None:
    measure = db.get(ActivityDurability, activity_id)
    return measure.temperature_c if measure is not None else None


# --- Tâche planifiée --------------------------------------------------


def fill_temperatures(db: Session, *, weather=activity_weather, limit: int = _WEATHER_PER_RUN) -> int:
    """Complète la température des sorties mesurées, les plus récentes d'abord."""

    rows = db.execute(
        select(ActivityDurability, Activity, AthleteProfile)
        .join(Activity, Activity.id == ActivityDurability.activity_id)
        .join(AthleteProfile, AthleteProfile.id == Activity.athlete_profile_id)
        .where(
            ActivityDurability.weather_checked_at.is_(None),
            ActivityDurability.drift_percent.is_not(None),
        )
        .order_by(Activity.start_at.desc())
        .limit(limit)
    ).all()
    found: dict[UUID, float | None] = {}
    for _, activity, profile in rows:
        position = _start_position(db, activity.id) or (profile.latitude, profile.longitude)
        if position[0] is None or position[1] is None:
            found[activity.id] = None
            continue
        try:
            conditions = weather(
                latitude=position[0],
                longitude=position[1],
                start_at=activity.start_at,
                duration_seconds=activity.elapsed_time_seconds or activity.moving_time_seconds or 0,
            )
        except ActivityWeatherError:
            # Service en panne : on réessaie à la prochaine tâche.
            break
        found[activity.id] = conditions["temperature_c"] if conditions else None

    for measure, activity, _ in rows:
        if activity.id in found:
            measure.temperature_c = found[activity.id]
            measure.weather_checked_at = _now()
    if found:
        db.commit()
    return len(found)


def _start_position(db: Session, activity_id: UUID) -> tuple[float, float] | None:
    streams = dict(
        db.execute(
            select(ActivityStream.stream_type, ActivityStream.data).where(
                ActivityStream.activity_id == activity_id,
                ActivityStream.stream_type.in_(("latitude", "longitude")),
            )
        ).all()
    )
    for latitude, longitude in zip(streams.get("latitude") or (), streams.get("longitude") or ()):
        point = normalize_stream_number(latitude), normalize_stream_number(longitude)
        if point[0] is not None and point[1] is not None:
            return point
    return None


def update_endurance_safely(db: Session) -> None:
    """Variante pour la tâche planifiée : une erreur n'arrête pas la synchro."""

    try:
        measured = sum(
            refresh_endurance(db, profile_id)
            for profile_id in db.scalars(select(AthleteProfile.id)).all()
        )
        fill_temperatures(db)
        if measured:
            print(f"[INFO] Endurance mesurée sur {measured} sortie(s) longue(s).")
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(db, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Mesure de l'endurance impossible : {exc}")


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)
