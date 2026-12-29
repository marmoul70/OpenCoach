"""Rappel d'association d'une sortie synchronisée à sa séance prévue."""

from datetime import date, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.coaching.activity_link_reminder import (
    LinkCandidateActivity,
    LinkCandidateSession,
    build_activity_link_reminders,
    send_activity_link_reminders,
)
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models.activity import Activity
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.models.notification import Notification
from opencoach.database.models.training_session import TrainingSession
from opencoach.database.models.user import User

THURSDAY = date(2026, 12, 3)
SATURDAY = date(2026, 12, 5)


def _activity(day, kind="running", km=10.2):
    return LinkCandidateActivity(
        id=uuid4(), day=day, kind=kind, label="Course", distance_km=km
    )


def _session(day, type_="aerobic_easy", title="Endurance facile"):
    return LinkCandidateSession(id=uuid4(), day=day, type=type_, title=title)


def test_sortie_proche_d_une_seance_prevue():
    session = _session(THURSDAY)
    [reminder] = build_activity_link_reminders([_activity(SATURDAY)], [session])

    assert reminder.session_id == session.id
    assert reminder.url == f"/training/{session.id}"
    assert "samedi 5 décembre (10,2 km)" in reminder.body
    assert "« Endurance facile » de jeudi 3 décembre" in reminder.body


def test_pas_de_rappel_sans_seance_proche():
    assert build_activity_link_reminders(
        [_activity(SATURDAY)], [_session(SATURDAY - timedelta(days=3))]
    ) == []


def test_type_d_effort_compatible():
    strength = _session(SATURDAY, "strength_core", "Gainage")
    assert build_activity_link_reminders([_activity(SATURDAY)], [strength]) == []
    [reminder] = build_activity_link_reminders(
        [_activity(SATURDAY, kind="strength", km=None)], [strength]
    )
    assert "du même jour" in reminder.body


def test_une_seance_ne_recoit_qu_un_rappel_et_la_plus_proche_gagne():
    same_day = _session(SATURDAY, title="Sortie longue")
    earlier = _session(THURSDAY)
    reminders = build_activity_link_reminders(
        [_activity(SATURDAY), _activity(SATURDAY)], [earlier, same_day]
    )
    assert [r.session_id for r in reminders] == [same_day.id, earlier.id]


@pytest.fixture
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db
    engine.dispose()


def test_notification_envoyee_une_seule_fois(session):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    session.add(profile)
    session.flush()
    session.add(
        TrainingSession(
            id=uuid4(),
            athlete_profile_id=profile.id,
            date=THURSDAY,
            type="aerobic_easy",
            sport_type="Run",
            title="Endurance facile",
            description="",
            duration_minutes=45,
            intensity="easy",
            status="planned",
        )
    )
    sync_start = datetime(2026, 12, 5, 21, 0)
    session.add_all(
        [
            Activity(
                id=uuid4(),
                athlete_profile_id=profile.id,
                provider="coros",
                provider_activity_id="run",
                name="Course",
                sport_type="Course extérieure",
                start_at=datetime(2026, 12, 5, 9, 57),
                distance_m=10200,
                created_at=datetime(2026, 12, 5, 21, 14),
            ),
            Activity(
                id=uuid4(),
                athlete_profile_id=profile.id,
                provider="coros",
                provider_activity_id="swim",
                name="Natation",
                sport_type="Natation piscine",
                start_at=datetime(2026, 12, 5, 13, 41),
                distance_m=175,
                created_at=datetime(2026, 12, 5, 21, 14),
            ),
        ]
    )
    session.commit()

    assert send_activity_link_reminders(
        session, profile.id, imported_since=sync_start
    ) == 1
    # Synchro suivante : aucune nouvelle activité, aucun nouveau rappel.
    assert send_activity_link_reminders(
        session, profile.id, imported_since=datetime(2026, 12, 6, 9, 0)
    ) == 0

    [notification] = session.scalars(select(Notification)).all()
    assert notification.title == "Nouvelle sortie synchronisée"
    assert notification.category == "training"


def test_sortie_en_cours_attend_ses_vrais_chiffres(session):
    # Synchro pendant la course (2026-12-29) : COROS n'a qu'un résumé partiel et pas encore le fichier.
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    session.add(profile)
    session.flush()
    session.add(TrainingSession(
        id=uuid4(), athlete_profile_id=profile.id, date=SATURDAY, type="aerobic_easy", sport_type="Run",
        title="Endurance facile", description="", duration_minutes=90, intensity="easy", status="planned",
    ))
    run = Activity(
        id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id="run", name="Course",
        sport_type="Course extérieure", start_at=datetime(2026, 12, 5, 9, 0), distance_m=6900,
        created_at=datetime(2026, 12, 5, 9, 50),
    )
    session.add(run)
    session.commit()

    # Pendant la course : rien.
    assert send_activity_link_reminders(
        session, profile.id, imported_since=datetime(2026, 12, 5, 9, 45), now=datetime(2026, 12, 5, 9, 50),
    ) == 0
    # La sortie se termine, le fichier arrive : rappel avec la vraie distance, à la synchro suivante.
    from opencoach.database.models.activity_detail import ActivityDetail

    run.distance_m = 14400
    session.add(ActivityDetail(activity_id=run.id))
    session.commit()
    assert send_activity_link_reminders(
        session, profile.id, imported_since=datetime(2026, 12, 5, 10, 45), now=datetime(2026, 12, 5, 10, 50),
    ) == 1
    [notification] = session.scalars(select(Notification)).all()
    assert "(14,4 km)" in notification.body
    # Et jamais deux fois.
    assert send_activity_link_reminders(
        session, profile.id, imported_since=datetime(2026, 12, 5, 11, 0), now=datetime(2026, 12, 5, 11, 5),
    ) == 0
