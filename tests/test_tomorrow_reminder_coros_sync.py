from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException

from opencoach.commands import send_tomorrow_training_reminder as reminder_command


@pytest.fixture(autouse=True)
def no_session_route(monkeypatch):
    """Le parcours associé est testé à part (test_session_route.py)."""

    monkeypatch.setattr(reminder_command, "_send_session_route", lambda *_args, **_kwargs: None)


class FakeDatabase:
    def __init__(self, connection):
        self.connection = connection

    def scalar(self, _statement):
        return self.connection


def test_day_before_sync_uses_existing_coros_push_flow(monkeypatch):
    profile_id = uuid4()
    session_id = uuid4()
    connection = SimpleNamespace(enabled=True)
    database = FakeDatabase(connection)
    calls = []

    def fake_push(**kwargs):
        calls.append(kwargs)
        return {
            "status": "synced",
            "message": "La séance a été ajoutée au calendrier COROS.",
        }

    monkeypatch.setattr(
        reminder_command,
        "push_training_session_to_coros",
        fake_push,
    )

    message = reminder_command._sync_session_to_coros(
        database,
        athlete_profile_id=profile_id,
        session_id=session_id,
    )

    assert message == "COROS : La séance a été ajoutée au calendrier COROS."
    assert len(calls) == 1
    assert calls[0]["session_id"] == session_id
    assert calls[0]["athlete_profile_id"] == profile_id
    assert calls[0]["payload"].confirmed_no_duplicate is False


def test_day_before_sync_skips_when_coros_is_disabled(monkeypatch):
    database = FakeDatabase(SimpleNamespace(enabled=False))

    def unexpected_push(**_kwargs):
        raise AssertionError("COROS must not be called when disabled")

    monkeypatch.setattr(
        reminder_command,
        "push_training_session_to_coros",
        unexpected_push,
    )

    assert reminder_command._sync_session_to_coros(
        database,
        athlete_profile_id=uuid4(),
        session_id=uuid4(),
    ) is None


def test_day_before_sync_reports_coros_errors_without_raising(monkeypatch):
    database = FakeDatabase(SimpleNamespace(enabled=True))

    def failed_push(**_kwargs):
        raise HTTPException(
            status_code=409,
            detail="Séance déjà en cours de synchronisation.",
        )

    monkeypatch.setattr(
        reminder_command,
        "push_training_session_to_coros",
        failed_push,
    )

    message = reminder_command._sync_session_to_coros(
        database,
        athlete_profile_id=uuid4(),
        session_id=uuid4(),
    )

    assert message == (
        "Synchronisation COROS non effectuée : "
        "Séance déjà en cours de synchronisation."
    )


class FakeIntervalsSync:
    def __init__(self, *, connected=True, error=None):
        self.connected = connected
        self.error = error
        self.calls = []

    def is_connected(self, _athlete_profile_id):
        return self.connected

    def sync_period(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error


def _use_intervals(monkeypatch, fake):
    monkeypatch.setattr(
        "opencoach.api.coaching.dependencies.build_intervals_workout_sync_service",
        lambda **_kwargs: fake,
    )


def test_day_before_sends_the_day_to_intervals(monkeypatch):
    from datetime import date

    fake = FakeIntervalsSync()
    _use_intervals(monkeypatch, fake)
    profile_id = uuid4()

    reminder_command._sync_day_to_intervals(object(), athlete_profile_id=profile_id, day=date(2027, 3, 10))

    assert fake.calls == [{"athlete_profile_id": profile_id, "start_date": date(2027, 3, 10), "end_date": date(2027, 3, 10)}]


def test_day_before_intervals_skipped_or_failing_never_raises(monkeypatch):
    from datetime import date

    disconnected = FakeIntervalsSync(connected=False)
    _use_intervals(monkeypatch, disconnected)
    reminder_command._sync_day_to_intervals(object(), athlete_profile_id=uuid4(), day=date(2027, 3, 10))
    assert disconnected.calls == []

    failing = FakeIntervalsSync(error=RuntimeError("Intervals indisponible"))
    _use_intervals(monkeypatch, failing)
    reminder_command._sync_day_to_intervals(object(), athlete_profile_id=uuid4(), day=date(2027, 3, 10))
    assert len(failing.calls) == 1
