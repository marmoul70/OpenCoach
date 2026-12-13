"""Bilan de saison : lecture des sorties, courses et séances de l'année."""

from __future__ import annotations

from datetime import date, datetime, time
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from opencoach.coaching.season_review import SeasonRace, SeasonReview, SeasonRun, build_season_review
from opencoach.services.training_trends import RUNNING_SPORT_TYPES, deduplicate_activities

# Course jugée « trail » au-delà de ce dénivelé par km.
_TRAIL_ELEVATION_PER_KM = 20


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
        )
        for activity in activities
        if activity.sport_type in RUNNING_SPORT_TYPES
    ]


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
            or_(Race.status == "completed", Race.activity_id.is_not(None)),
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

    return build_season_review(
        year=year,
        today=today,
        runs=_runs(activities),
        previous_runs=_runs(_year_activities(db, athlete_profile_id, year - 1)),
        races=[
            SeasonRace(
                day=race.date,
                name=race.name,
                distance_km=race.actual_distance_km or race.distance_km,
                elevation_gain_m=race.actual_elevation_gain_m or race.elevation_gain_m,
                time_minutes=race.actual_time_minutes,
            )
            for race in races
        ],
        other_minutes=sum(_minutes(item) for item in activities if item.sport_type not in RUNNING_SPORT_TYPES),
        planned_sessions=sum(counts.values()),
        completed_sessions=counts.get("completed", 0),
        trail=trail,
        upcoming_races=sum(1 for race in all_races if race.date > today and race.status != "cancelled"),
    )
