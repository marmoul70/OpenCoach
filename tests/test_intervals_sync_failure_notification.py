"""Une panne Intervals.icu ne doit produire qu'une alerte par série d'échecs."""

from __future__ import annotations

from uuid import uuid4

from opencoach.commands import sync_intervals
from opencoach.services.system_notification_state import SystemNotificationState


def test_alerte_unique_meme_si_le_push_echoue(monkeypatch, tmp_path):
    etat = tmp_path / "system-alerts.json"
    envois = []

    class PushEnPanne:
        def __init__(self, session):
            pass

        def send_system_sync_error(self, **kwargs):
            envois.append(kwargs["user_id"])
            raise RuntimeError("réseau indisponible")

    monkeypatch.setattr(
        sync_intervals,
        "SystemNotificationState",
        lambda: SystemNotificationState(etat),
    )
    monkeypatch.setattr(sync_intervals, "PushNotificationService", PushEnPanne)

    utilisateur = uuid4()

    # Trois passages du timer pendant la panne.
    for _ in range(3):
        sync_intervals._notify_sync_failure(None, user_id=utilisateur)

    assert envois == [utilisateur]
