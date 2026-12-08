"""Garde-fous de la synchronisation COROS.

- Échec d'une synchronisation : alerte immédiate (connexion expirée
  ou erreur), une seule fois jusqu'au prochain succès.
- Synchronisation en retard : la dernière synchro réussie dépasse la
  fréquence choisie de plus de ``STALE_MARGIN``. Vérifié par chaque
  tâche planifiée (COROS, Intervals, santé) : si l'une s'arrête, les
  autres le signalent.

Les alertes passent par les notifications système (centre de
notifications + push selon les réglages de l'appareil).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

STALE_MARGIN = timedelta(hours=3)
# Les activités sont relues toutes les 15 minutes.
ACTIVITIES_STALE_AFTER = timedelta(hours=2)
PROVIDER = "coros"


@dataclass(frozen=True, slots=True)
class CorosSyncHealth:
    user_id: UUID
    athlete_profile_id: UUID
    interval_hours: int
    last_synced_at: datetime | None
    overdue_hours: int | None


def overdue_duration(
    *,
    last_synced_at: datetime | None,
    interval_hours: int,
    now: datetime,
) -> timedelta | None:
    """Âge de la dernière synchro si elle est en retard, sinon None."""

    if interval_hours <= 0 or last_synced_at is None:
        return None
    age = _naive(now) - _naive(last_synced_at)
    if age > timedelta(hours=interval_hours) + STALE_MARGIN:
        return age
    return None


def connection_overdue(
    *,
    last_synced_at: datetime | None,
    config: dict | None,
    now: datetime,
) -> tuple[timedelta, int] | None:
    """Retard de la synchro complète ou de celle des activités.

    Retourne (âge de la dernière synchro réussie, fréquence de référence
    en heures) ou None si tout est à l'heure.
    """

    from opencoach.services.coros_activities_sync import last_activities_sync_at

    config = config or {}
    interval = int(config.get("sync_interval_hours", 12))
    full = overdue_duration(
        last_synced_at=last_synced_at,
        interval_hours=interval,
        now=now,
    )
    if full is not None:
        return full, interval
    if interval <= 0 or not config.get("coros_initial_import_completed"):
        return None
    candidates = [
        value
        for value in (last_synced_at, last_activities_sync_at(config))
        if value is not None
    ]
    if not candidates:
        return None
    age = _naive(now) - max(_naive(value) for value in candidates)
    if age > ACTIVITIES_STALE_AFTER:
        return age, 0
    return None


def list_coros_sync_health(
    session: Session,
    *,
    now: datetime | None = None,
) -> list[CorosSyncHealth]:
    from opencoach.database.models import (
        AthleteProfile,
        IntegrationConnection,
        User,
    )

    now = now or datetime.now(timezone.utc)
    rows = session.execute(
        select(
            User.id,
            AthleteProfile.id,
            IntegrationConnection.config,
            IntegrationConnection.last_synced_at,
        )
        .join(AthleteProfile, AthleteProfile.user_id == User.id)
        .join(
            IntegrationConnection,
            IntegrationConnection.athlete_profile_id == AthleteProfile.id,
        )
        .where(
            User.active.is_(True),
            IntegrationConnection.provider == PROVIDER,
            IntegrationConnection.enabled.is_(True),
        )
    )
    health = []
    for user_id, profile_id, config, last_synced_at in rows:
        interval = int((config or {}).get("sync_interval_hours", 12))
        overdue = connection_overdue(
            last_synced_at=last_synced_at,
            config=config,
            now=now,
        )
        age = overdue[0] if overdue else None
        health.append(
            CorosSyncHealth(
                user_id=user_id,
                athlete_profile_id=profile_id,
                interval_hours=interval,
                last_synced_at=last_synced_at,
                overdue_hours=int(age.total_seconds() // 3600) if age else None,
            )
        )
    return health


def check_coros_sync_staleness(
    session: Session,
    *,
    now: datetime | None = None,
    state=None,
) -> int:
    """Alerte une fois par retard ; réarmée dès que la synchro repart."""

    from opencoach.services.system_notification_state import (
        SystemNotificationState,
    )

    state = state or SystemNotificationState()
    sent = 0
    for item in list_coros_sync_health(session, now=now):
        key = f"coros_stale:{item.user_id}"
        if item.overdue_hours is None:
            state.mark_success(key)
            continue
        if not state.should_notify(key):
            continue
        state.mark_failed(key)
        _send(
            session,
            user_id=item.user_id,
            title="Synchronisation COROS en retard",
            body=(
                f"Aucune synchro COROS réussie depuis {item.overdue_hours} h : "
                "tes sorties et tes données santé ne remontent plus. "
                "Ouvre Réglages → COROS et lance une synchronisation."
            ),
        )
        sent += 1
    return sent


def notify_coros_sync_result(
    session: Session,
    *,
    user_id: UUID,
    status: str,
    connection_disabled: bool,
    state=None,
) -> bool:
    """Alerte au premier échec, réarmée au succès suivant."""

    from opencoach.services.system_notification_state import (
        SystemNotificationState,
    )

    state = state or SystemNotificationState()
    key = f"coros_sync:{user_id}"
    if status == "success":
        state.mark_success(key)
        return False
    if status in {"busy", "missing"} or not state.should_notify(key):
        return False
    # Marqué avant l'envoi : une panne réseau ne doit pas renvoyer
    # l'alerte toutes les 15 minutes.
    state.mark_failed(key)
    if connection_disabled:
        title = "Connexion COROS expirée"
        body = (
            "COROS a refusé l'accès : reconnecte ton compte dans "
            "Réglages → COROS pour reprendre la synchronisation."
        )
    else:
        title = "Synchronisation COROS en échec"
        body = (
            "La synchronisation automatique COROS a échoué. Lance une "
            "synchronisation dans Réglages → COROS ; je réessaierai aussi "
            "à la prochaine échéance."
        )
    _send(session, user_id=user_id, title=title, body=body)
    return True


def _send(session: Session, *, user_id: UUID, title: str, body: str) -> None:
    from opencoach.services.push_notification import PushNotificationService

    PushNotificationService(session).send_system_sync_error(
        user_id=user_id,
        title=title,
        body=body,
        url="/settings",
    )
    session.commit()


def run_watchdog_safely(session: Session) -> None:
    """Appel depuis une tâche planifiée : ne lève jamais."""

    try:
        check_coros_sync_staleness(session)
    except Exception as exc:  # noqa: BLE001
        rollback = getattr(session, "rollback", None)
        if rollback is not None:
            rollback()
        print(f"[AVERTISSEMENT] Contrôle de la synchro COROS impossible : {exc}")


def _naive(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)
