"""Accès aux parcours GPX des courses (toujours filtré par athlète)."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models.race import Race
from opencoach.database.models.race_course import RaceCourse
from opencoach.planning.race_course import (
    Course,
    points_to_json,
    waypoints_to_json,
)


def get_race_course(
    db: Session,
    *,
    athlete_profile_id: UUID,
    race_id: UUID,
) -> RaceCourse | None:
    return db.scalar(
        select(RaceCourse).where(
            RaceCourse.athlete_profile_id == athlete_profile_id,
            RaceCourse.race_id == race_id,
        )
    )


def race_belongs_to_athlete(
    db: Session,
    *,
    athlete_profile_id: UUID,
    race_id: UUID,
) -> bool:
    return (
        db.scalar(
            select(Race.id).where(
                Race.id == race_id,
                Race.athlete_profile_id == athlete_profile_id,
            )
        )
        is not None
    )


def save_race_course(
    db: Session,
    *,
    athlete_profile_id: UUID,
    race_id: UUID,
    course: Course,
    file_name: str,
) -> RaceCourse:
    """Crée ou remplace le parcours d'une course."""

    record = get_race_course(
        db,
        athlete_profile_id=athlete_profile_id,
        race_id=race_id,
    )
    if record is None:
        record = RaceCourse(
            race_id=race_id,
            athlete_profile_id=athlete_profile_id,
        )
        db.add(record)

    record.file_name = file_name[:255] or "parcours.gpx"
    record.distance_km = course.distance_km
    record.elevation_gain_m = course.elevation_gain_m
    record.elevation_loss_m = course.elevation_loss_m
    record.points = points_to_json(course.points)
    record.waypoints = waypoints_to_json(course.waypoints)
    db.commit()
    db.refresh(record)
    return record


def delete_race_course(
    db: Session,
    *,
    athlete_profile_id: UUID,
    race_id: UUID,
) -> bool:
    record = get_race_course(
        db,
        athlete_profile_id=athlete_profile_id,
        race_id=race_id,
    )
    if record is None:
        return False
    db.delete(record)
    db.commit()
    return True
