from dataclasses import dataclass

from opencoach.services.push_notification import PushNotificationService


@dataclass
class FakeSubscription:
    endpoint: str
    user_id: str = "test-user-id"
    p256dh: str = "p256dh"
    auth: str = "auth"
    badge_count: int = 0
    system_notifications_enabled: bool = True
    system_sync_errors_enabled: bool = True
    system_backup_errors_enabled: bool = True
    training_reminder_enabled: bool = True


class FakeRepository:
    def __init__(self, subscriptions):
        self.subscriptions = subscriptions
        self.incremented = []
        self.deleted = []

    def list_all(self):
        return self.subscriptions

    def list_for_user(self, user_id):
        return [
            subscription
            for subscription in self.subscriptions
            if subscription.user_id == user_id
        ]

    def increment_badge(self, endpoint):
        self.incremented.append(endpoint)

    def delete_by_endpoint(self, endpoint):
        self.deleted.append(endpoint)


class FakeNotificationRepository:
    def __init__(self):
        self.created = []

    def create(self, **kwargs):
        self.created.append(kwargs)
        return kwargs


class DummySession:
    pass


def create_service(subscriptions):
    service = PushNotificationService(DummySession())
    service.repository = FakeRepository(subscriptions)
    service.notification_repository = FakeNotificationRepository()
    return service


def configure_push(monkeypatch):
    monkeypatch.setenv("OPENCOACH_VAPID_PRIVATE_KEY", "private-key")
    monkeypatch.setenv(
        "OPENCOACH_VAPID_SUBJECT",
        "mailto:test@opencoach.local",
    )


def capture_sent(service, monkeypatch):
    sent = []
    monkeypatch.setattr(
        service,
        "_send_one",
        lambda **kwargs: sent.append(kwargs["subscription"].endpoint),
    )
    return sent


def test_sync_error_persists_once_and_ignores_legacy_device_flags(
    monkeypatch,
):
    configure_push(monkeypatch)
    enabled = FakeSubscription(endpoint="enabled")
    disabled_sync = FakeSubscription(
        endpoint="disabled-sync",
        system_sync_errors_enabled=False,
    )
    disabled_system = FakeSubscription(
        endpoint="disabled-system",
        system_notifications_enabled=False,
    )
    service = create_service([enabled, disabled_sync, disabled_system])
    sent = capture_sent(service, monkeypatch)

    report = service.send_system_sync_error(
        user_id="test-user-id",
        title="Test",
        body="Erreur sync",
    )

    # Les types reçus se règlent par compte : les anciens réglages
    # par appareil ne bloquent plus l'envoi.
    assert sent == ["enabled", "disabled-sync", "disabled-system"]
    assert report.sent == 3
    assert report.failed == 0
    assert report.removed == 0
    assert len(service.notification_repository.created) == 1
    assert service.notification_repository.created[0]["category"] == "system"
    assert service.notification_repository.created[0]["severity"] == "error"


def test_backup_error_persists_once_per_user_even_with_multiple_devices(
    monkeypatch,
):
    configure_push(monkeypatch)
    subscriptions = [
        FakeSubscription(endpoint="device-a", user_id="user-a"),
        FakeSubscription(endpoint="device-a2", user_id="user-a"),
        FakeSubscription(endpoint="device-b", user_id="user-b"),
        FakeSubscription(
            endpoint="device-c-disabled",
            user_id="user-c",
            system_backup_errors_enabled=False,
        ),
    ]
    service = create_service(subscriptions)
    sent = capture_sent(service, monkeypatch)

    report = service.send_system_backup_error(
        title="Sauvegarde",
        body="Échec de sauvegarde",
    )

    assert sent == ["device-a", "device-a2", "device-b", "device-c-disabled"]
    assert report.sent == 4
    assert {
        item["user_id"]
        for item in service.notification_repository.created
    } == {"user-a", "user-b", "user-c"}
    assert len(service.notification_repository.created) == 3


def test_sync_error_is_persisted_when_user_has_no_push_device(
    monkeypatch,
):
    service = create_service([])
    report = service.send_system_sync_error(
        user_id="test-user-id",
        title="Test",
        body="Erreur",
    )

    assert report.sent == 0
    assert len(service.notification_repository.created) == 1
    assert service.notification_repository.created[0]["user_id"] == "test-user-id"


def test_training_reminder_is_persisted_even_when_push_unconfigured(
    monkeypatch,
):
    monkeypatch.delenv("OPENCOACH_VAPID_PRIVATE_KEY", raising=False)
    subscription = FakeSubscription(
        endpoint="disabled-training",
        training_reminder_enabled=False,
    )
    service = create_service([subscription])

    import pytest

    from opencoach.services.push_notification import PushConfigurationError

    with pytest.raises(PushConfigurationError):
        service.send_training_reminder(
            user_id="test-user-id",
            title="Séance demain",
            body="Sortie facile",
            url="/training",
        )

    assert len(service.notification_repository.created) == 1
    assert service.notification_repository.created[0]["category"] == "training"


def test_weekly_debrief_is_persisted_without_push_devices():
    service = create_service([])

    report = service.send_weekly_debrief_notification(
        user_id="test-user-id",
        title="Programme prêt",
        body="Ta semaine est prête.",
    )

    assert report.sent == 0
    assert len(service.notification_repository.created) == 1
    assert service.notification_repository.created[0]["category"] == "coaching"


def test_push_failure_does_not_remove_persisted_notification(monkeypatch):
    configure_push(monkeypatch)
    subscription = FakeSubscription(endpoint="endpoint")
    service = create_service([subscription])

    def fail_delivery(**kwargs):
        from pywebpush import WebPushException
        raise WebPushException("push unavailable")

    monkeypatch.setattr(service, "_send_one", fail_delivery)
    report = service.send_system_sync_error(
        user_id="test-user-id",
        title="Test",
        body="Erreur",
    )

    assert report.failed == 1
    assert len(service.notification_repository.created) == 1


def test_local_vapid_subject_is_replaced():
    from opencoach.services.push_notification import (
        FALLBACK_VAPID_SUBJECT,
        effective_vapid_subject,
    )

    # Apple répond 403 BadJwtToken à un contact sur un domaine local.
    assert effective_vapid_subject("mailto:admin@opencoach.local") == FALLBACK_VAPID_SUBJECT
    assert effective_vapid_subject("mailto:root@localhost") == FALLBACK_VAPID_SUBJECT
    assert effective_vapid_subject("n'importe quoi") == FALLBACK_VAPID_SUBJECT
    assert effective_vapid_subject("mailto:moi@exemple.fr") == "mailto:moi@exemple.fr"
    assert effective_vapid_subject("https://coach.exemple.fr") == "https://coach.exemple.fr"


def test_push_badge_is_the_unread_count(monkeypatch):
    import json

    configure_push(monkeypatch)
    service = create_service([FakeSubscription(endpoint="iphone")])
    service.notification_repository.unread_count = lambda user_id: 3
    payloads = []
    monkeypatch.setattr(service, "_send_one", lambda **kwargs: payloads.append(json.loads(kwargs["payload"])))

    service.send_training_reminder(user_id="test-user-id", title="Ce matin", body="", url="/")

    assert payloads[0]["badge"] == 3


def test_send_test_reaches_every_device_without_persisting(monkeypatch):
    configure_push(monkeypatch)
    service = create_service([FakeSubscription(endpoint="iphone"), FakeSubscription(endpoint="pc")])
    sent = capture_sent(service, monkeypatch)

    report = service.send_test(user_id="test-user-id")

    assert sent == ["iphone", "pc"]
    assert report.sent == 2
    assert service.notification_repository.created == []
