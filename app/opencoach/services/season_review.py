"""Bilan de l'année : lecture des sorties, courses et séances de l'année."""

from __future__ import annotations

from datetime import date, datetime, time
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from opencoach.coaching.season_review import (
    SeasonRace,
    SeasonRecord,
    SeasonReview,
    SeasonRun,
    SportShare,
    build_season_review,
)
from opencoach.services.best_efforts import year_best_efforts
from opencoach.services.training_trends import RUNNING_SPORT_TYPES, deduplicate_activities

# Course jugée « trail » au-delà de ce dénivelé par km.
_TRAIL_ELEVATION_PER_KM = 20
# Temps fort de vitesse : la première distance courue dans l'année.
_FASTEST_DISTANCES = (("10 km", "10 km le plus rapide"), ("5 km", "5 km le plus rapide"))

# Familles de sport de « Tes heures » ; le reste va dans « Autres ».
_SPORT_FAMILIES = {
    "Trail": {"Trail", "TrailRun"},
    "Route": RUNNING_SPORT_TYPES - {"Trail", "TrailRun"},
    "Vélo": {"Vélo", "Vélo d'intérieur", "Ride", "VirtualRide", "GravelRide", "MountainBikeRide"},
    "Renforcement": {"Renforcement musculaire", "Entraînement hybride", "Cardio en salle", "WeightTraining", "Workout"},
    "Natation": {"Natation piscine", "Eau calme", "Eau libre", "Swim", "OpenWaterSwim"},
    "Marche": {"Marche", "Randonnée", "Walk", "Hike"},
}
_MAX_SPORTS = 5
_OTHER = "Autres"
_PROFILE_POINTS = 48


def _year_activities(db: Session, athlete_profile_id: UUID, year: int):
    from opencoach.database.models import Activity

    return deduplicate_activities(
        db.scalars(
            select(Activity).where(
                Activity.athlete_profile_id == athlete_profile_id,
                Activity.start_at >= datetime.combine(date(year, 1, 1), time.min),
                Activity.start_at < datetime.combine(date(year + 1, 1, 1), time.min),
            )
        ).all()
    )


def _minutes(activity) -> float:
    return (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60


def _runs(activities) -> list[SeasonRun]:
    return [
        SeasonRun(
            day=(activity.start_at_local or activity.start_at).date(),
            name=activity.name or "Sortie",
            distance_km=(activity.distance_m or 0) / 1000,
            elevation_gain_m=activity.elevation_gain_m or 0,
            minutes=_minutes(activity),
            provider=activity.provider,
            provider_activity_id=activity.provider_activity_id,
            trail=activity.sport_type in _SPORT_FAMILIES["Trail"],
        )
        for activity in activities
        if activity.sport_type in RUNNING_SPORT_TYPES
    ]


def _sports(activities) -> list[SportShare]:
    """Temps passé par famille de sport, les plus petites regroupées."""

    minutes: dict[str, float] = {}
    for activity in activities:
        label = next((name for name, types in _SPORT_FAMILIES.items() if activity.sport_type in types), _OTHER)
        minutes[label] = minutes.get(label, 0.0) + _minutes(activity)
    other = minutes.pop(_OTHER, 0.0)
    ranked = sorted(minutes.items(), key=lambda item: -item[1])
    other += sum(value for _, value in ranked[_MAX_SPORTS:])
    shares = [SportShare(label, round(value)) for label, value in ranked[:_MAX_SPORTS] if value >= 1]
    return shares + ([SportShare(_OTHER, round(other))] if other >= 1 else [])


def _effort_time(seconds: int) -> str:
    hours, rest = divmod(seconds, 3600)
    minutes, seconds = divmod(rest, 60)
    return f"{hours}:{minutes:02d}:{seconds:02d}" if hours else f"{minutes}:{seconds:02d}"


def _fastest(db: Session, athlete_profile_id: UUID, *, year: int, today: date, runs: list[SeasonRun]) -> SeasonRecord | None:
    names = {(run.provider, run.provider_activity_id): run for run in runs}
    efforts = {item.label: item for item in year_best_efforts(db, athlete_profile_id, year=year, today=today)}
    for distance, label in _FASTEST_DISTANCES:
        effort = efforts.get(distance)
        run = names.get((effort.provider, effort.provider_activity_id)) if effort else None
        if run is not None:
            return SeasonRecord(
                label, _effort_time(effort.duration_seconds), run.name, run.day, run.provider, run.provider_activity_id
            )
    return None


def altitude_profiles(db: Session, athlete_profile_id: UUID, records) -> dict[str, list[float]]:
    """Profil d'altitude allégé (48 points) des sorties marquantes."""

    from opencoach.database.models import Activity, ActivityStream

    wanted = {record.provider_activity_id for record in records if record.provider_activity_id}
    if not wanted:
        return {}
    rows = db.execute(
        select(Activity.provider, Activity.provider_activity_id, ActivityStream.data)
        .join(ActivityStream, ActivityStream.activity_id == Activity.id)
        .where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.provider_activity_id.in_(wanted),
            ActivityStream.stream_type == "altitude",
        )
    ).all()
    profiles = {}
    for provider, provider_activity_id, data in rows:
        values = [float(value) for value in data or () if value is not None]
        if len(values) < _PROFILE_POINTS:
            continue
        step = (len(values) - 1) / (_PROFILE_POINTS - 1)
        profiles[f"{provider}/{provider_activity_id}"] = [
            round(values[round(index * step)], 1) for index in range(_PROFILE_POINTS)
        ]
    return profiles


def available_years(db: Session, athlete_profile_id: UUID, today: date) -> list[int]:
    from opencoach.database.models import Activity

    first = db.scalar(select(func.min(Activity.start_at)).where(Activity.athlete_profile_id == athlete_profile_id))
    start = first.year if first is not None else today.year
    return list(range(today.year, start - 1, -1))


def build_review_for(db: Session, *, athlete_profile_id: UUID, year: int, today: date) -> SeasonReview:
    from opencoach.database.models import TrainingSession
    from opencoach.database.models.race import Race

    activities = _year_activities(db, athlete_profile_id, year)
    races = db.scalars(
        select(Race).where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.date >= date(year, 1, 1),
            Race.date <= date(year, 12, 31),
            Race.date <= today,
            or_(Race.status.in_(("completed", "abandoned")), Race.activity_id.is_not(None)),
            Race.status != "not_participated",
        )
    ).all()
    all_races = db.scalars(select(Race).where(Race.athlete_profile_id == athlete_profile_id)).all()
    trail = any(
        race.distance_km and (race.elevation_gain_m or 0) / race.distance_km >= _TRAIL_ELEVATION_PER_KM
        for race in all_races
    )

    end = min(date(year, 12, 31), today)
    sessions = db.execute(
        select(TrainingSession.status, func.count()).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date >= date(year, 1, 1),
            TrainingSession.date < end,
            # Les sorties en plus ne font pas partie du programme du coach.
            TrainingSession.type.not_in(("rest", "supplementary")),
        ).group_by(TrainingSession.status)
    ).all()
    counts = {status: count for status, count in sessions}
    runs = _runs(activities)

    return build_season_review(
        year=year,
        today=today,
        runs=runs,
        previous_runs=_runs(_year_activities(db, athlete_profile_id, year - 1)),
        races=[
            SeasonRace(
                day=race.date,
                name=race.name,
                distance_km=race.actual_distance_km or race.distance_km,
                elevation_gain_m=race.actual_elevation_gain_m or race.elevation_gain_m,
                time_minutes=race.actual_time_minutes,
                id=str(race.id),
                status=str(race.status),
            )
            for race in races
        ],
        sports=_sports(activities),
        fastest=_fastest(db, athlete_profile_id, year=year, today=today, runs=runs),
        planned_sessions=sum(counts.values()),
        completed_sessions=counts.get("completed", 0),
        trail=trail,
        upcoming_races=sum(1 for race in all_races if race.date > today and race.status != "cancelled"),
    )
