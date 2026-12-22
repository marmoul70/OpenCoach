"""Messages du jour : un « tag » pour que le nouveau remplace l'ancien."""

import json
from types import SimpleNamespace

from opencoach.services import push_notification
from opencoach.services.push_notification import PushNotificationService


def _payloads(monkeypatch, tag):
    sent = []
    monkeypatch.setenv("OPENCOACH_VAPID_PRIVATE_KEY", "cle")
    monkeypatch.setenv("OPENCOACH_VAPID_SUBJECT", "mailto:test@example.org")
    service = PushNotificationService.__new__(PushNotificationService)
    service._badge_for = lambda subscription: 2
    service.repository = SimpleNamespace(increment_badge=lambda endpoint: None)
    monkeypatch.setattr(
        PushNotificationService, "_send_one",
        staticmethod(lambda **kwargs: sent.append(json.loads(kwargs["payload"]))),
    )
    service._send_to_subscriptions(
        subscriptions=[SimpleNamespace(endpoint="https://push.example/1")],
        title="Titre", body="Texte", url="/", tag=tag,
    )
    return sent


def test_daily_messages_carry_a_tag(monkeypatch) -> None:
    assert _payloads(monkeypatch, "checkin")[0]["tag"] == "checkin"
    assert "tag" not in _payloads(monkeypatch, None)[0]


def test_dated_reminders_are_not_replaceable() -> None:
    assert "reminders" not in push_notification.REPLACEABLE_KINDS
    assert "activity_link" not in push_notification.REPLACEABLE_KINDS
    assert "morning_briefing" in push_notification.REPLACEABLE_KINDS
