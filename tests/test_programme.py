"""Programme : création à la demande, semaine vide, arrêt, cycle de charge."""

from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from opencoach.api.app import app
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
    get_current_user_id,
)
from opencoach.coaching.constraint_impact import (
    blocked_training_dates,
    resume_date_in_week,
)
from opencoach.coaching.programme import (
    IdleHistory,
    missing_profile_settings,
    reason_not_to_plan,
    restart_decision,
    week_to_create,
)
from opencoach.coaching.training_cycle import (
    PastWeek,
    count_loading_weeks,
    usual_weekly_load,
)
from opencoach.coaching.weekly_debrief import (
    WeeklyDebriefFacts,
    WeeklyDebriefVerdict,
    build_weekly_debrief,
)
from opencoach.database.base import Base
from opencoach.database.models import (
    AthleteConstraint,
    AthleteProfile,
    TrainingSession,
    User,
    WeeklyTrainingPlan,
)
from opencoach.database.session import get_db

MONDAY = date(2026, 12, 14)


@pytest.fixture
def context():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(
            id=uuid4(),
            user_id=user.id,
            available_days=[0, 1, 2, 3, 4, 5, 6],
            weekly_sessions=4,
            weekly_duration_minutes=240,
        )
        db.add(profile)
        db.commit()

        def override_db():
            with factory() as session:
                yield session

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile.id
        app.dependency_overrides[get_current_user_id] = lambda: user.id
        yield TestClient(app), db, profile
        app.dependency_overrides.clear()
    engine.dispose()


def test_new_account_gets_sessions_without_any_history(context):
    client, db, _ = context
    assert client.get("/api/coach/programme").json()["status"] == "missing"

    response = client.post("/api/coach/programme")
    assert response.status_code == 200, response.text
    start = date.fromisoformat(response.json()["week_start"])

    sessions = db.scalars(select(TrainingSession)).all()
    assert sessions
    assert all(session.date >= date.today() for session in sessions)
    assert all(start <= session.date <= start + timedelta(days=6) for session in sessions)
    assert client.get("/api/coach/programme").json()["status"] == "ready"

    # Deuxième appui : rien n'est créé en double.
    client.post("/api/coach/programme")
    db.expire_all()
    assert len(db.scalars(select(WeeklyTrainingPlan)).all()) == 1
    assert len(db.scalars(select(TrainingSession)).all()) == len(sessions)


def test_incomplete_profile_says_what_is_missing(context):
    client, db, profile = context
    profile.available_days = []
    profile.weekly_sessions = None
    db.commit()
    body = client.get("/api/coach/programme").json()
    assert body["status"] == "incomplete_profile"
    assert len(body["missing_settings"]) == 2
    assert client.post("/api/coach/programme").status_code == 422


def test_no_programme_during_a_declared_stop(context):
    client, db, profile = context
    today = date.today()
    db.add(
        AthleteConstraint(
            athlete_profile_id=profile.id,
            start_date=today - timedelta(days=1),
            end_date=today + timedelta(days=20),
            constraint_type="injury",
            availability="unavailable",
            running_allowed=False,
            cross_training_allowed=False,
        )
    )
    db.commit()
    assert client.get("/api/coach/programme").json()["status"] == "paused"
    assert client.post("/api/coach/programme").status_code == 409
    assert not db.scalars(select(TrainingSession)).all()


def test_late_in_the_week_the_next_one_is_created():
    every_day = list(range(7))
    assert week_to_create(MONDAY, every_day) == MONDAY
    assert week_to_create(MONDAY + timedelta(days=5), every_day) == MONDAY
    assert week_to_create(MONDAY + timedelta(days=6), every_day) == MONDAY + timedelta(days=7)
    # Un seul jour par semaine : il suffit qu'il ne soit pas passé.
    assert week_to_create(MONDAY, [6]) == MONDAY


def test_empty_week_gets_a_programme_but_not_an_abandoned_account():
    def history(**values):
        base = dict(
            next_week_planned=False,
            recently_active=False,
            planned_this_week=True,
            planned_three_weeks_ago=False,
        )
        return IdleHistory(**(base | values))

    assert reason_not_to_plan(history()) is None
    assert reason_not_to_plan(history(recently_active=True, planned_three_weeks_ago=True)) is None
    assert reason_not_to_plan(history(planned_three_weeks_ago=True))
    assert reason_not_to_plan(history(planned_this_week=False))
    assert reason_not_to_plan(history(next_week_planned=True))
    assert restart_decision().load_factor == 0.9


def test_missing_settings_accepts_a_complete_profile():
    assert missing_profile_settings(
        SimpleNamespace(available_days=[0, 6], weekly_sessions=2)
    ) == ()


def _stop(start: date, end: date, **values):
    return SimpleNamespace(**({
        "constraint_type": "injury",
        "start_date": start,
        "end_date": end,
        "availability": "unavailable",
        "running_allowed": False,
    } | values))


def test_stop_blocks_its_days_and_resumes_within_the_week():
    stop = _stop(MONDAY - timedelta(days=5), MONDAY + timedelta(days=2))
    assert blocked_training_dates((stop,), MONDAY) == {
        MONDAY, MONDAY + timedelta(days=1), MONDAY + timedelta(days=2),
    }
    assert resume_date_in_week((stop,), MONDAY) == MONDAY + timedelta(days=3)
    # Toute la semaine, ou voyage sans interdiction de courir : pas de reprise.
    assert resume_date_in_week((_stop(MONDAY, MONDAY + timedelta(days=6)),), MONDAY) is None
    travel = _stop(MONDAY, MONDAY, constraint_type="travel", availability="limited", running_allowed=True)
    assert blocked_training_dates((travel,), MONDAY) == frozenset()


def _week(index: int, *, load: float = 300, week_type: str | None = "loading", complete: bool = True):
    return PastWeek(
        week_start=MONDAY - timedelta(weeks=index),
        week_type=week_type,
        load=load,
        minutes=250,
        complete=complete,
    )


def test_loading_weeks_are_counted_until_the_last_light_week():
    weeks = (_week(1, load=0, complete=False), _week(2), _week(3), _week(4, load=180, week_type="recovery"), _week(5))
    assert count_loading_weeks(weeks) == 3
    assert usual_weekly_load(weeks) == 300
    # Une semaine presque vide a servi de repos.
    assert count_loading_weeks((_week(1), _week(2, load=40), _week(3), _week(4))) == 1


def _facts(**values) -> WeeklyDebriefFacts:
    return WeeklyDebriefFacts(**(dict(
        week_start=MONDAY,
        week_end=MONDAY + timedelta(days=6),
        planned_sessions=5,
        completed_sessions=5,
        skipped_sessions=0,
        supplementary_sessions=0,
        planned_duration_minutes=300.0,
        actual_duration_minutes=300.0,
        planned_load=300.0,
        actual_load=300.0,
        key_sessions_planned=2,
        key_sessions_completed=2,
        history_confidence=1.0,
    ) | values))


def test_overload_needs_more_than_planned_and_more_than_usual():
    def verdict(**values):
        return build_weekly_debrief(_facts(**values)).verdict

    overload = WeeklyDebriefVerdict.OVERLOAD
    assert verdict(actual_load=390, actual_duration_minutes=360, usual_load=300) is overload
    # Plus que prévu, mais comme d'habitude : pas une surcharge.
    assert verdict(actual_load=390, actual_duration_minutes=360, usual_load=380) is not overload
    # Durée respectée : l'écart de charge vient de la mesure.
    assert verdict(actual_load=390, usual_load=300) is not overload


def test_generation_date_is_read_in_paris_time():
    from opencoach.training.weekly_load_projection_service import (
        WeeklyLoadProjectionService,
    )

    late_sunday = datetime(2026, 12, 13, 23, 30, tzinfo=timezone.utc)
    assert WeeklyLoadProjectionService._local_date(late_sunday) == MONDAY
    assert WeeklyLoadProjectionService._local_date(None) is None


def test_displayed_long_run_is_the_one_of_the_programme(context):
    from opencoach.api.coach import _with_planned_long_runs
    from opencoach.schemas.coach import CoachTrajectoryWeekResponse

    _, db, profile = context
    db.add(
        TrainingSession(
            athlete_profile_id=profile.id,
            date=MONDAY + timedelta(days=6),
            type="long_endurance",
            title="Sortie longue",
            duration_minutes=140,
            elevation_gain_m=350,
            status="planned",
        )
    )
    db.commit()
    weeks = [
        CoachTrajectoryWeekResponse(
            week_start=start,
            week_end=start + timedelta(days=6),
            mode="maintenance",
            phase="base",
            week_type="loading",
            phase_week_index=1,
            target_load=300,
            load_min=270,
            load_max=330,
            long_run_target_minutes=155,
        )
        for start in (MONDAY, MONDAY + timedelta(days=7))
    ]
    shown = _with_planned_long_runs(weeks, db=db, athlete_profile_id=profile.id)
    assert [week.long_run_target_minutes for week in shown] == [140, 155]
    assert shown[0].long_run_elevation_gain_m == 350
