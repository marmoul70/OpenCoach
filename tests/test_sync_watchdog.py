"""Garde-fous de la synchronisation COROS."""

from datetime import datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import (
    AthleteProfile,
    IntegrationConnection,
    Notification,
    User,
)
from opencoach.services.sync_watchdog import (
    check_coros_sync_staleness,
    notify_coros_sync_result,
    overdue_duration,
)
from opencoach.services.system_notification_state import SystemNotificationState

NOW = datetime(2026, 12, 8, 11, 0)


def test_retard_au_dela_de_la_frequence_plus_marge():
    assert overdue_duration(
        last_synced_at=NOW - timedelta(hours=14), interval_hours=12, now=NOW
    ) is None
    assert overdue_duration(
        last_synced_at=NOW - timedelta(hours=16), interval_hours=12, now=NOW
    ) == timedelta(hours=16)
    # Synchro automatique désactivée : pas d'alerte.
    assert overdue_duration(
        last_synced_at=NOW - timedelta(days=5), interval_hours=0, now=NOW
    ) is None


@pytest.fixture
def db():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def state(tmp_path):
    return SystemNotificationState(tmp_path / "alerts.json")


def _connection(db, *, last_synced_at, interval=12):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    db.add(user)
    db.flush()
    profile = AthleteProfile(id=uuid4(), user_id=user.id)
    db.add(profile)
    db.flush()
    connection = IntegrationConnection(
        id=uuid4(),
        athlete_profile_id=profile.id,
        provider="coros",
        enabled=True,
        config={"sync_interval_hours": interval},
        last_synced_at=last_synced_at,
    )
    db.add(connection)
    db.commit()
    return user, connection


def _titles(db):
    return [n.title for n in db.scalars(select(Notification)).all()]


def test_alerte_de_retard_une_seule_fois_puis_rearmee(db, state):
    _, connection = _connection(db, last_synced_at=NOW - timedelta(hours=20))

    assert check_coros_sync_staleness(db, now=NOW, state=state) == 1
    assert check_coros_sync_staleness(db, now=NOW, state=state) == 0
    assert _titles(db) == ["Synchronisation COROS en retard"]

    # La synchro repart : l'alerte est réarmée pour un prochain retard.
    connection.last_synced_at = NOW
    db.commit()
    assert check_coros_sync_staleness(db, now=NOW, state=state) == 0
    later = NOW + timedelta(hours=20)
    assert check_coros_sync_staleness(db, now=later, state=state) == 1


def test_echec_puis_succes(db, state):
    user, _ = _connection(db, last_synced_at=NOW)
    kwargs = dict(user_id=user.id, connection_disabled=False, state=state)

    assert notify_coros_sync_result(db, status="error", **kwargs) is True
    assert notify_coros_sync_result(db, status="error", **kwargs) is False
    assert notify_coros_sync_result(db, status="success", **kwargs) is False
    assert notify_coros_sync_result(db, status="error", **kwargs) is True
    assert _titles(db) == [
        "Synchronisation COROS en échec",
        "Synchronisation COROS en échec",
    ]


def test_connexion_expiree(db, state):
    user, _ = _connection(db, last_synced_at=NOW)

    notify_coros_sync_result(
        db,
        user_id=user.id,
        status="error",
        connection_disabled=True,
        state=state,
    )

    [notification] = db.scalars(select(Notification)).all()
    assert notification.title == "Connexion COROS expirée"
    assert notification.url == "/settings"


def test_retard_de_la_synchro_des_activites():
    from opencoach.services.sync_watchdog import connection_overdue

    config = {
        "sync_interval_hours": 12,
        "coros_initial_import_completed": True,
        "coros_activities_sync": {
            "status": "success",
            "finished_at": (NOW - timedelta(minutes=20)).isoformat() + "+00:00",
        },
    }
    # Synchro complète il y a 6 h, activités il y a 20 min : à l'heure.
    assert connection_overdue(
        last_synced_at=NOW - timedelta(hours=6), config=config, now=NOW
    ) is None
    # Activités bloquées depuis 3 h : alerte.
    config["coros_activities_sync"]["finished_at"] = (
        (NOW - timedelta(hours=3)).isoformat() + "+00:00"
    )
    overdue = connection_overdue(
        last_synced_at=NOW - timedelta(hours=6), config=config, now=NOW
    )
    assert overdue is not None and overdue[0] == timedelta(hours=3)


def test_cibles_de_la_synchro_des_activites(db):
    from opencoach.commands.sync_coros import list_activity_sync_targets

    _, ready = _connection(db, last_synced_at=NOW)
    ready.config = {"sync_interval_hours": 12, "coros_initial_import_completed": True}
    ready.encrypted_secret = b"x"
    _, initial = _connection(db, last_synced_at=None)
    initial.encrypted_secret = b"x"
    _, disabled = _connection(db, last_synced_at=NOW, interval=0)
    disabled.config = {"sync_interval_hours": 0, "coros_initial_import_completed": True}
    disabled.encrypted_secret = b"x"
    db.commit()

    assert list_activity_sync_targets(db, exclude=set()) == [ready.athlete_profile_id]
    assert list_activity_sync_targets(db, exclude={ready.athlete_profile_id}) == []
