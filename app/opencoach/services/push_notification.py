from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from uuid import UUID

from pywebpush import WebPushException, webpush
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import PushSubscription, User
from opencoach.database.repositories.sql_notification import (
    SqlNotificationRepository,
)
from opencoach.database.repositories.sql_push_subscription import (
    SqlPushSubscriptionRepository,
)
from opencoach.services.notification_preferences import notification_enabled

logger = logging.getLogger(__name__)

# Apple refuse (403 BadJwtToken) un contact VAPID sur un domaine local
# comme « admin@opencoach.local », valeur posée par les anciennes installations.
FALLBACK_VAPID_SUBJECT = "mailto:opencoach@example.com"


def effective_vapid_subject(subject: str) -> str:
    """Contact VAPID accepté par les services push (Apple compris)."""

    value = subject.strip()
    if value.startswith("https://"):
        host = value[len("https://"):].split("/", 1)[0]
    elif value.startswith("mailto:") and "@" in value:
        host = value.rsplit("@", 1)[1]
    else:
        return FALLBACK_VAPID_SUBJECT
    host = host.lower().split(":", 1)[0]
    if (
        "." not in host
        or host == "localhost"
        or host.endswith((".local", ".localhost", ".lan", ".internal", ".home"))
    ):
        return FALLBACK_VAPID_SUBJECT
    return value


# Messages du jour : le nouveau remplace l'ancien sur l'écran (pas les
# rappels datés ni les associations de sorties, qui sont chacun distincts).
REPLACEABLE_KINDS = frozenset({
    "morning_briefing",
    "tomorrow_session",
    "checkin",
    "checkin_noon",
    "nutrition_expiry",
    "sync_errors",
    "backup_errors",
    "journal_errors",
    "weather_alerts",
})


@dataclass(frozen=True)
class PushDeliveryReport:
    sent: int
    failed: int
    removed: int
    persisted: bool = False


class PushConfigurationError(RuntimeError):
    """Configuration Web Push OpenCoach invalide."""


class PushNotificationService:
    """Persiste les événements puis tente leur livraison Web Push.

    Le choix des types reçus se fait par compte (``notification_preferences``) ;
    les anciens réglages par appareil ne sont plus consultés.
    """

    def __init__(self, session: Session) -> None:
        self.session = session
        self.repository = SqlPushSubscriptionRepository(session)
        self.notification_repository = SqlNotificationRepository(session)

    def _active_user_ids(self, fallback: set[UUID]) -> set[UUID]:
        # Les notifications système globales doivent aussi exister pour
        # les comptes actifs qui n'ont pas encore enregistré d'appareil Push.
        if not hasattr(self.session, "scalars"):
            return fallback
        return set(
            self.session.scalars(
                select(User.id).where(User.active.is_(True))
            )
        )

    def _persist_for_users(
        self,
        *,
        user_ids: set[UUID],
        title: str,
        body: str,
        url: str,
        category: str,
        severity: str = "info",
    ) -> None:
        # Persistance indépendante du succès Push et des préférences par appareil.
        for user_id in user_ids:
            self.notification_repository.create(
                user_id=user_id,
                title=title,
                body=body,
                category=category,
                severity=severity,
                url=url,
            )

    def send_to_all(
        self,
        *,
        title: str,
        body: str,
        url: str = "/",
    ) -> PushDeliveryReport:
        subscriptions = self.repository.list_all()
        user_ids = self._active_user_ids(
            {subscription.user_id for subscription in subscriptions}
        )
        self._persist_for_users(
            user_ids=user_ids,
            title=title,
            body=body,
            url=url,
            category="system",
        )
        return self._send_to_subscriptions(
            persisted=bool(user_ids),
            subscriptions=subscriptions,
            title=title,
            body=body,
            url=url,
        )

    def send_system_sync_error(
        self,
        *,
        user_id: UUID,
        title: str,
        body: str,
        url: str = "/settings",
    ) -> PushDeliveryReport:
        if not notification_enabled(self.session, user_id, "sync_errors"):
            return PushDeliveryReport(sent=0, failed=0, removed=0)
        self._persist_for_users(
            user_ids={user_id},
            title=title,
            body=body,
            url=url,
            category="system",
            severity="error",
        )
        subscriptions = self.repository.list_for_user(user_id)
        return self._send_to_subscriptions(
            subscriptions=subscriptions,
            title=title,
            body=body,
            url=url,
            persisted=True,
        )

    def send_system_backup_error(
        self,
        *,
        title: str,
        body: str,
        url: str = "/admin",
    ) -> PushDeliveryReport:
        return self.send_admin_alert(kind="backup_errors", title=title, body=body, url=url)

    def send_admin_alert(
        self,
        *,
        kind: str,
        title: str,
        body: str,
        url: str,
    ) -> PushDeliveryReport:
        """Alerte sur l'instance : seuls les admins la reçoivent (``admin_only``)."""

        all_subscriptions = self.repository.list_all()
        user_ids = {
            user_id
            for user_id in self._active_user_ids(
                {subscription.user_id for subscription in all_subscriptions}
            )
            if notification_enabled(self.session, user_id, kind)
        }
        self._persist_for_users(
            user_ids=user_ids,
            title=title,
            body=body,
            url=url,
            category="system",
            severity="error",
        )
        subscriptions = [
            subscription
            for subscription in all_subscriptions
            if subscription.user_id in user_ids
        ]
        return self._send_to_subscriptions(
            subscriptions=subscriptions,
            title=title,
            body=body,
            url=url,
            persisted=bool(user_ids),
        )

    def send_weekly_debrief_notification(
        self,
        *,
        user_id: UUID,
        title: str,
        body: str,
        url: str = "/training",
    ) -> PushDeliveryReport:
        if not notification_enabled(self.session, user_id, "weekly_program"):
            return PushDeliveryReport(sent=0, failed=0, removed=0)
        self._persist_for_users(
            user_ids={user_id},
            title=title,
            body=body,
            url=url,
            category="coaching",
        )
        subscriptions = self.repository.list_for_user(user_id)
        try:
            return self._send_to_subscriptions(
                subscriptions=subscriptions,
                title=title,
                body=body,
                url=url,
                persisted=True,
            )
        except PushConfigurationError:
            # L'événement est déjà en base : une configuration VAPID
            # absente ne doit pas déclencher de doublons au prochain cron.
            return PushDeliveryReport(
                sent=0,
                failed=len(subscriptions),
                removed=0,
                persisted=True,
            )

    def send_test(self, *, user_id: UUID) -> PushDeliveryReport:
        """Notification de test sur tous les appareils du compte.

        Non enregistrée dans le centre : elle ne sert qu'à vérifier la
        réception, le son et le badge.
        """

        return self._send_to_subscriptions(
            subscriptions=self.repository.list_for_user(user_id),
            title="Test OpenCoach",
            body="Les notifications arrivent bien sur cet appareil.",
            url="/settings",
        )

    def send_training_reminder(
        self,
        *,
        user_id: UUID,
        title: str,
        body: str,
        url: str,
        kind: str | None = None,
        category: str = "training",
    ) -> PushDeliveryReport:
        """``kind`` : type de notification (préférences de l'athlète) ;
        ``category`` : rangement dans la page Notifications."""

        if not notification_enabled(self.session, user_id, kind):
            return PushDeliveryReport(sent=0, failed=0, removed=0)
        self._persist_for_users(
            user_ids={user_id},
            title=title,
            body=body,
            url=url,
            category=category,
        )
        subscriptions = self.repository.list_for_user(user_id)
        if not subscriptions:
            from opencoach.services.notification_email import send_fallback_email

            try:
                send_fallback_email(self.session, user_id=user_id, kind=kind, title=title, body=body)
            except Exception:  # noqa: BLE001 - la notification reste enregistrée
                logger.warning("E-mail de secours impossible à préparer.", exc_info=True)
        return self._send_to_subscriptions(
            subscriptions=subscriptions,
            title=title,
            body=body,
            url=url,
            persisted=True,
            tag=kind if kind in REPLACEABLE_KINDS else None,
        )

    def _send_to_subscriptions(
        self,
        *,
        subscriptions: list[PushSubscription],
        title: str,
        body: str,
        url: str,
        persisted: bool = False,
        tag: str | None = None,
    ) -> PushDeliveryReport:
        private_key = os.getenv(
            "OPENCOACH_VAPID_PRIVATE_KEY",
            "",
        ).strip()
        subject = os.getenv(
            "OPENCOACH_VAPID_SUBJECT",
            "",
        ).strip()

        if not subscriptions:
            return PushDeliveryReport(
                sent=0,
                failed=0,
                removed=0,
                persisted=persisted,
            )

        if not private_key:
            raise PushConfigurationError(
                "OPENCOACH_VAPID_PRIVATE_KEY n'est pas configurée."
            )
        if not subject:
            raise PushConfigurationError(
                "OPENCOACH_VAPID_SUBJECT n'est pas configuré."
            )

        sent = 0
        failed = 0
        removed = 0
        for subscription in subscriptions:
            try:
                badge_count = self._badge_for(subscription)
                message = {
                    "title": title,
                    "body": body,
                    "url": url,
                    "badge": badge_count,
                }
                if tag:
                    # Un nouveau message du même type remplace l'ancien
                    # au lieu de s'empiler sur l'écran de verrouillage.
                    message["tag"] = tag
                payload = json.dumps(
                    message,
                    ensure_ascii=False,
                )
                self._send_one(
                    subscription=subscription,
                    payload=payload,
                    private_key=private_key,
                    subject=subject,
                )
                self.repository.increment_badge(subscription.endpoint)
                sent += 1
            except WebPushException as exc:
                status_code = (
                    exc.response.status_code
                    if exc.response is not None
                    else None
                )
                if status_code in {404, 410}:
                    self.repository.delete_by_endpoint(subscription.endpoint)
                    removed += 1
                    continue
                reason = ""
                if exc.response is not None:
                    reason = (exc.response.text or "")[:200]
                # Ex. Apple : 403 BadJwtToken si OPENCOACH_VAPID_SUBJECT est invalide.
                logger.warning(
                    "Notification push refusée (%s) %s", status_code, reason
                )
                failed += 1

        return PushDeliveryReport(
            sent=sent,
            failed=failed,
            removed=removed,
            persisted=persisted,
        )

    def _badge_for(self, subscription: PushSubscription) -> int:
        """Badge de l'icône : notifications non lues du compte.

        Repli sur le compteur de l'appareil si le centre est indisponible.
        """

        counter = getattr(self.notification_repository, "unread_count", None)
        if counter is not None:
            try:
                return max(1, int(counter(subscription.user_id)))
            except Exception:  # noqa: BLE001
                pass
        return subscription.badge_count + 1

    @staticmethod
    def _send_one(
        *,
        subscription: PushSubscription,
        payload: str,
        private_key: str,
        subject: str,
    ) -> None:
        webpush(
            subscription_info={
                "endpoint": subscription.endpoint,
                "keys": {
                    "p256dh": subscription.p256dh,
                    "auth": subscription.auth,
                },
            },
            data=payload,
            vapid_private_key=private_key,
            vapid_claims={"sub": effective_vapid_subject(subject)},
            timeout=15,
        )
