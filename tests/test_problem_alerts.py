"""Notification des nouvelles erreurs du journal aux administrateurs."""

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database.base import Base
from opencoach.database.models import ProblemReport
from opencoach.services import push_notification
from opencoach.services.problem_alerts import notify_new_problems
from opencoach.services.problem_log import Problem, store_problem

NOON = datetime(2026, 12, 12, 11, 0, tzinfo=timezone.utc)


@pytest.fixture
def env(monkeypatch):
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    sent = []
    monkeypatch.setattr(
        push_notification.PushNotificationService,
        "send_admin_alert",
        lambda self, **values: sent.append(values),
    )
    with Session(engine) as session:
        yield session, sent


def note(session, title, *, source="server", level="error", location="GET /api/x"):
    store_problem(session, Problem(source, level, title, location), now=NOON.replace(tzinfo=None))


def test_errors_are_grouped_and_sent_once(env):
    session, sent = env
    note(session, "Échec a")
    note(session, "Échec b")
    note(session, "Séance refusée", level="refused")
    note(session, "Météo absente", level="warning")

    assert notify_new_problems(session, now=NOON) == 2
    assert sent[0]["title"] == "2 nouvelles erreurs OpenCoach"
    assert sent[0]["url"] == "/admin?section=journal"
    note(session, "Échec a")
    assert notify_new_problems(session, now=NOON + timedelta(hours=2)) == 0


def test_error_back_after_being_resolved_is_sent_again(env):
    session, sent = env
    note(session, "Échec a")
    notify_new_problems(session, now=NOON)
    session.scalar(select(ProblemReport)).resolved_at = NOON.replace(tzinfo=None)
    session.commit()
    note(session, "Échec a")
    assert notify_new_problems(session, now=NOON + timedelta(hours=1)) == 1
    assert len(sent) == 2


def test_at_most_one_message_per_hour(env):
    session, sent = env
    note(session, "Échec a")
    notify_new_problems(session, now=NOON)
    note(session, "Échec b")
    assert notify_new_problems(session, now=NOON + timedelta(minutes=15)) == 0
    assert notify_new_problems(session, now=NOON + timedelta(hours=1)) == 1
    assert len(sent) == 2


def test_nothing_at_night(env):
    session, sent = env
    note(session, "Échec a")
    assert notify_new_problems(session, now=NOON.replace(hour=2)) == 0
    assert notify_new_problems(session, now=NOON) == 1
    assert len(sent) == 1


def test_failures_with_their_own_alert_are_not_doubled(env):
    session, sent = env
    note(session, "Synchro en échec", source="task", location="Synchronisation COROS")
    note(session, "Sauvegarde en échec", source="task", location="Sauvegarde")
    assert notify_new_problems(session, now=NOON) == 0
    note(session, "Débrief en échec", source="task", location="Débrief de la semaine")
    assert notify_new_problems(session, now=NOON) == 1
    assert sent[0]["body"] == "Débrief en échec"
