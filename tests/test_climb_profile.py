"""Profil personnel de montée/descente et temps de passage."""

from opencoach.planning.race_course import CoursePoint, build_course_plan
from opencoach.training.climb_profile import (
    ActivityTrace,
    ClimbProfile,
    bucket_index,
    build_climb_profile,
    generic_factor,
)


def _trace(segments, flat_pace=6.0):
    """Sortie 1 Hz : segments (distance m, pente, facteur d'allure)."""

    time, distance, altitude = [0.0], [0.0], [300.0]
    for length, grade, factor in segments:
        speed = 1000 / (flat_pace * factor * 60)
        covered = 0.0
        while covered < length:
            step = min(speed, length - covered)
            covered += step
            time.append(time[-1] + step / speed)
            distance.append(distance[-1] + step)
            altitude.append(altitude[-1] + step * grade)
    return ActivityTrace(time_s=time, distance_m=distance, altitude_m=altitude)


def _hilly(flat_pace=6.0):
    return _trace(
        [(2000, 0.0, 1.0), (2000, 0.09, 2.0), (2000, -0.09, 0.9), (1000, 0.0, 1.0)],
        flat_pace=flat_pace,
    )


def test_profile_learns_personal_climb_cost():
    # Allures différentes d'une sortie à l'autre : le rapport au plat reste.
    profile = build_climb_profile([_hilly(5.0), _hilly(6.0), _hilly(7.5)])

    assert profile is not None
    assert profile.activity_count == 3
    assert abs(profile.factor(0.09) - 2.0) < 0.15
    assert abs(profile.factor(-0.09) - 0.9) < 0.1
    # Tranche jamais mesurée : modèle général.
    assert profile.factor(0.25) == generic_factor(0.25)


def test_profile_needs_enough_hilly_activities():
    flat = _trace([(6000, 0.0, 1.0)])
    assert build_climb_profile([_hilly(), _hilly(), flat]) is None
    assert build_climb_profile([]) is None


def test_stops_are_ignored():
    with_stop = _trace(
        [(2000, 0.0, 1.0), (2000, 0.09, 2.0), (200, 0.09, 40.0), (2000, -0.09, 0.9), (1000, 0.0, 1.0)]
    )
    profile = build_climb_profile([with_stop, with_stop, with_stop])
    assert profile is not None
    assert abs(profile.factor(0.09) - 2.0) < 0.15


def _course():
    points, distance, elevation = [], 0.0, 500.0
    for grade, length in ((0.0, 3000), (0.10, 3000), (0.0, 3000)):
        for _ in range(int(length / 20)):
            points.append(CoursePoint(45.0, 3.0 + distance / 1e5, distance, elevation))
            distance += 20
            elevation += 20 * grade
    points.append(CoursePoint(45.0, 3.0 + distance / 1e5, distance, elevation))
    return points


def test_course_plan_follows_personal_profile():
    points = _course()
    generic = build_course_plan(points, [], total_minutes=90)
    strong_climber = ClimbProfile(factors={bucket_index(0.1): 1.3}, activity_count=4)
    personal = build_course_plan(points, [], total_minutes=90, climb_profile=strong_climber)

    def climb_minutes(plan):
        return sum(section.minutes for section in plan.sections if section.kind == "climb")

    assert generic.personal_activity_count is None
    assert personal.personal_activity_count == 4
    # Bon grimpeur : moins de temps dans la montée, total inchangé.
    assert climb_minutes(personal) < climb_minutes(generic)
    assert abs(personal.sections[-1].arrival_minutes - 90) < 0.2


def test_service_reads_running_streams_of_the_athlete():
    from datetime import datetime
    from uuid import uuid4

    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from opencoach.database.base import Base
    from opencoach.database.models import Activity, AthleteProfile, User
    from opencoach.database.models.activity_detail import ActivityDetail, ActivityStream
    from opencoach.services.climb_profile import load_climb_profile

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        profiles = []
        for _ in range(2):
            user = User(id=uuid4(), email=f"{uuid4()}@example.test")
            db.add(user)
            db.flush()
            profile = AthleteProfile(id=uuid4(), user_id=user.id)
            db.add(profile)
            profiles.append(profile.id)
        db.flush()

        def add(profile_id, sport, day):
            activity = Activity(
                athlete_profile_id=profile_id, provider="coros", provider_activity_id=str(uuid4()),
                name="Sortie", sport_type=sport, start_at=datetime(2026, 12, day, 8),
            )
            db.add(activity)
            db.flush()
            db.add(ActivityDetail(activity_id=activity.id, interval_summary=[]))
            trace = _hilly()
            for name, data in (("time", trace.time_s), ("distance", trace.distance_m), ("altitude", trace.altitude_m)):
                db.add(ActivityStream(activity_id=activity.id, stream_type=name, data=data))

        mine, other = profiles
        add(mine, "Trail", 1)
        add(mine, "Course extérieure", 2)
        add(mine, "Vélo d'intérieur", 3)  # pas de la course : ignoré
        add(other, "Trail", 4)            # autre athlète : ignoré
        db.flush()

        now = datetime(2026, 12, 9)
        assert load_climb_profile(db, athlete_profile_id=mine, now=now) is None
        add(mine, "TrailRun", 5)
        db.flush()
        profile = load_climb_profile(db, athlete_profile_id=mine, now=now)
        assert profile is not None and profile.activity_count == 3
        # Gardé en mémoire tant que les sorties ne changent pas…
        assert load_climb_profile(db, athlete_profile_id=mine, now=now) is profile
        # … recalculé dès qu'une sortie arrive.
        add(mine, "Trail", 6)
        db.flush()
        assert load_climb_profile(db, athlete_profile_id=mine, now=now).activity_count == 4
    engine.dispose()
