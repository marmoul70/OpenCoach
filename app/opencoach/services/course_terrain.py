"""Relief de la course visée, pour les séances de côte et de descente.

Course visée : l'objectif principal, sinon la course la plus proche.
Avec une trace GPX, les vraies montées et descentes ; sinon un relief
générique estimé à partir de la distance et du D+ renseignés.
Les durées des montées et descentes suivent le temps visé (objectif,
sinon une estimation à partir de la VMA) et le profil personnel de
montée/descente quand il existe.
"""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteProfile
from opencoach.database.models.race import Race
from opencoach.database.models.race_course import RaceCourse
from opencoach.planning.course_terrain import (
    CourseTerrain,
    build_course_terrain,
    estimate_course_terrain,
)
from opencoach.planning.race_course import (
    build_course_plan,
    points_from_json,
    waypoints_from_json,
)
from opencoach.services.climb_profile import load_climb_profile

# Au-delà, la course est trop lointaine pour orienter les séances.
_HORIZON_DAYS = 26 * 7
# Allure d'estimation : environ 62 % de la VMA en kilomètres-effort.
_EFFORT_VMA_SHARE = 0.62


def _estimated_minutes(race: Race, course: RaceCourse, vma_kmh: float | None) -> float | None:
    if race.target_time_minutes:
        return float(race.target_time_minutes)
    if not vma_kmh:
        return None
    effort_km = course.distance_km + (course.elevation_gain_m or 0) / 100
    return effort_km / (vma_kmh * _EFFORT_VMA_SHARE) * 60


def load_course_terrain(
    db: Session,
    *,
    athlete_profile_id: UUID,
    reference_date: date,
) -> CourseTerrain | None:
    """Relief de la course visée, ou None sans parcours importé."""

    races = db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.status == "planned",
            Race.date >= reference_date,
            Race.date <= reference_date + timedelta(days=_HORIZON_DAYS),
        )
        .order_by(Race.date)
    ).all()
    if not races:
        return None
    # Course visée : l'objectif principal, sinon la plus proche.
    race = min(races, key=lambda item: (item.priority != "primary", item.date))

    course = db.scalar(
        select(RaceCourse).where(
            RaceCourse.race_id == race.id,
            RaceCourse.athlete_profile_id == athlete_profile_id,
        )
    )
    if course is None:
        # Pas de trace GPX : programme générique d'après km et D+.
        return estimate_course_terrain(
            race_name=race.name,
            race_date=race.date,
            distance_km=race.distance_km,
            elevation_gain_m=race.elevation_gain_m,
        )

    profile = db.get(AthleteProfile, athlete_profile_id)
    plan = build_course_plan(
        points_from_json(course.points),
        waypoints_from_json(course.waypoints),
        total_minutes=_estimated_minutes(race, course, profile.vma if profile else None),
        climb_profile=load_climb_profile(db, athlete_profile_id=athlete_profile_id),
    )
    return build_course_terrain(
        race_name=race.name,
        race_date=race.date,
        sections=plan.sections,
    )
