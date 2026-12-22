"""Alerte aux administrateurs quand la machine va mal (disque, mémoire, processeur, tunnel)."""

from collections import namedtuple
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.database.base import Base
from opencoach.services import push_notification, server_health_alerts
from opencoach.services.notification_preferences import NOTIFICATION_KINDS
from opencoach.services.server_health import HealthReaders
from opencoach.services.server_health_alerts import notify_server_health

Usage = namedtuple("Usage", "total used free")
NOON = datetime(2026, 12, 12, 11, 0, tzinfo=timezone.utc)
GB = 1024 ** 3


def readers(*, used_disk=10, mem_available=8, load=0.2, tunnel=None, now=NOON):
    return HealthReaders(
        now=lambda: now,
        disk_usage=lambda path: Usage(100 * GB, used_disk * GB, (100 - used_disk) * GB),
        meminfo=lambda: {"MemTotal": 16 * GB, "MemAvailable": mem_available * GB},
        loadavg=lambda: (load, load, load),
        cpu_count=lambda: 2,
        tunnel=lambda: tunnel or {"installed": True, "connected": True},
    )


@pytest.fixture
def env(monkeypatch):
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    sent = []
    monkeypatch.setattr(push_notification.PushNotificationService, "send_admin_alert", lambda self, **values: sent.append(values))
    with Session(engine) as session:
        yield session, sent


def test_rien_quand_tout_va_bien(env):
    session, sent = env
    assert notify_server_health(session, readers=readers()) == 0
    assert sent == []
    assert not server_health_alerts.STATE_PATH.exists()


def test_disque_une_fois_par_jour_puis_aggravation_tout_de_suite(env):
    session, sent = env
    assert notify_server_health(session, readers=readers(used_disk=88)) == 1
    assert sent[0]["title"] == "Disque : à surveiller"
    assert sent[0]["url"] == "/admin?section=health" and sent[0]["kind"] == "server_health"

    # Toutes les 15 minutes : pas de répétition.
    assert notify_server_health(session, readers=readers(used_disk=88, now=NOON + timedelta(minutes=15))) == 0
    # Pire : prévenu tout de suite.
    assert notify_server_health(session, readers=readers(used_disk=97, now=NOON + timedelta(minutes=30))) == 1
    assert sent[-1]["title"] == "Disque : problème"
    assert notify_server_health(session, readers=readers(used_disk=97, now=NOON + timedelta(hours=23))) == 0
    assert notify_server_health(session, readers=readers(used_disk=97, now=NOON + timedelta(hours=25))) == 1


def test_retour_a_la_normale_oublie_l_alerte(env):
    session, sent = env
    notify_server_health(session, readers=readers(load=5))
    notify_server_health(session, readers=readers(load=0.1, now=NOON + timedelta(hours=1)))
    assert notify_server_health(session, readers=readers(load=5, now=NOON + timedelta(hours=2))) == 1
    assert len(sent) == 2


def test_plusieurs_problemes_en_un_message(env):
    session, sent = env
    tunnel = {"installed": True, "connected": False, "has_token": True}
    assert notify_server_health(session, readers=readers(mem_available=0.2, tunnel=tunnel)) == 2
    assert sent[0]["title"] == "Le serveur OpenCoach a besoin de toi"
    assert "Mémoire" in sent[0]["body"] and "Accès internet" in sent[0]["body"]


def test_seuls_les_controles_sans_autre_alerte(env):
    session, sent = env
    # Mémoire « bien remplie » et processeur chargé sans être débordés : pas d'alerte.
    assert notify_server_health(session, readers=readers(mem_available=2, load=2.5)) == 0
    assert set(server_health_alerts.ALERTED) == {"disk", "memory", "load", "tunnel"}


def test_reserve_aux_administrateurs():
    kind = next(item for item in NOTIFICATION_KINDS if item.key == "server_health")
    assert kind.admin_only
