"""Synchronisation automatique COROS selon la fréquence configurée."""

from __future__ import annotations

from dataclasses import dataclass
import os
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from opencoach.database.models import (
    AthleteProfile,
    CorosSyncLock,
    IntegrationConnection,
    User,
)
from opencoach.database.session import SessionLocal
from opencoach.services.coros_sync_job import run_coros_sync_job


PROVIDER = "coros"
STALE_LOCK_AFTER = timedelta(minutes=30)


@dataclass(frozen=True, slots=True)
class CorosSyncTarget:
    athlete_profile_id: UUID
    interval_hours: int
    last_synced_at: datetime | None


def is_sync_due(
    *,
    now: datetime,
    interval_hours: int,
    last_synced_at: datetime | None,
) -> bool:
    """Indique si une connexion doit être synchronisée.

    Une fréquence nulle désactive l'automatisation. Une connexion
    jamais synchronisée est immédiatement éligible.
    """
    if interval_hours <= 0:
        return False
    if last_synced_at is None:
        return True
    current = now.replace(tzinfo=None) if now.tzinfo else now
    previous = (
        last_synced_at.replace(tzinfo=None)
        if last_synced_at.tzinfo
        else last_synced_at
    )
    return current - previous >= timedelta(hours=interval_hours)


def list_due_targets(session, *, now: datetime) -> list[CorosSyncTarget]:
    statement = (
        select(
            AthleteProfile.id,
            IntegrationConnection.config,
            IntegrationConnection.last_synced_at,
        )
        .join(User, User.id == AthleteProfile.user_id)
        .join(
            IntegrationConnection,
            IntegrationConnection.athlete_profile_id == AthleteProfile.id,
        )
        .where(
            User.active.is_(True),
            IntegrationConnection.provider == PROVIDER,
            IntegrationConnection.enabled.is_(True),
            IntegrationConnection.encrypted_secret.is_not(None),
        )
        .order_by(User.created_at)
    )
    targets: list[CorosSyncTarget] = []
    for profile_id, config, last_synced_at in session.execute(statement):
        interval = int((config or {}).get("sync_interval_hours", 12))
        if is_sync_due(
            now=now,
            interval_hours=interval,
            last_synced_at=last_synced_at,
        ):
            targets.append(CorosSyncTarget(profile_id, interval, last_synced_at))
    return targets


def _worker_is_alive(pid: object) -> bool:
    """Return conservatively whether a persisted worker PID may still be active."""
    if not isinstance(pid, int) or isinstance(pid, bool) or pid <= 0:
        return False
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except (PermissionError, OSError):
        # An OS error other than ESRCH is not proof that the process is gone.
        return True
    return True


def _acquire_lock(session, *, profile_id: UUID, job_id: UUID, now: datetime) -> bool:
    lock = session.get(CorosSyncLock, profile_id)
    if lock is not None:
        acquired = lock.acquired_at
        if now - acquired > STALE_LOCK_AFTER:
            connection = session.scalar(select(IntegrationConnection).where(
                IntegrationConnection.athlete_profile_id == profile_id,
                IntegrationConnection.provider == PROVIDER,
            ))
            state = ((connection.config or {}).get("coros_sync_job") or {}) if connection else {}
            same_active_job = (
                state.get("job_id") == lock.job_id
                and state.get("status") in {"pending", "running"}
            )
            if same_active_job and _worker_is_alive(state.get("worker_pid")):
                return False
            session.delete(lock)
            session.commit()
        else:
            return False
    session.add(CorosSyncLock(
        athlete_profile_id=profile_id,
        job_id=str(job_id),
        acquired_at=now,
    ))
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        return False
    return True


def list_coros_health_targets(session) -> list[tuple[UUID, UUID]]:
    """Profils COROS actifs, sous forme (user_id, athlete_profile_id).

    Utilisé par la collecte santé du matin, indépendamment de la
    fréquence de synchronisation configurée.
    """

    statement = (
        select(User.id, AthleteProfile.id)
        .join(User, User.id == AthleteProfile.user_id)
        .join(
            IntegrationConnection,
            IntegrationConnection.athlete_profile_id == AthleteProfile.id,
        )
        .where(
            User.active.is_(True),
            IntegrationConnection.provider == PROVIDER,
            IntegrationConnection.enabled.is_(True),
            IntegrationConnection.encrypted_secret.is_not(None),
        )
        .order_by(User.created_at)
    )
    return [(user_id, profile_id) for user_id, profile_id in session.execute(statement)]


def sync_coros_profile(profile_id: UUID, *, now: datetime | None = None) -> str:
    """Lance une synchronisation COROS pour un profil.

    Retourne le statut final du job : ``success``, ``failed``…,
    ``busy`` si un import est déjà actif, ``missing`` sans connexion.
    """

    if now is None:
        now = datetime.now(timezone.utc).replace(tzinfo=None)
    job_id = uuid4()
    with SessionLocal() as session:
        if not _acquire_lock(
            session,
            profile_id=profile_id,
            job_id=job_id,
            now=now,
        ):
            return "busy"
        connection = session.scalar(select(IntegrationConnection).where(
            IntegrationConnection.athlete_profile_id == profile_id,
            IntegrationConnection.provider == PROVIDER,
        ))
        if connection is None:
            session.delete(session.get(CorosSyncLock, profile_id))
            session.commit()
            return "missing"
        connection.config = {
            **(connection.config or {}),
            "coros_sync_job": {
                "job_id": str(job_id),
                "status": "pending",
                "created_at": now.replace(tzinfo=timezone.utc).isoformat(),
                "finished_at": None,
                "result": None,
                "error": None,
                "progress": {"category": None, "next_date": None},
            },
        }
        session.commit()

    run_coros_sync_job(
        job_id=job_id,
        athlete_profile_id=profile_id,
    )
    with SessionLocal() as session:
        connection = session.scalar(select(IntegrationConnection).where(
            IntegrationConnection.athlete_profile_id == profile_id,
            IntegrationConnection.provider == PROVIDER,
        ))
        if connection is None:
            return "missing"
        return ((connection.config or {}).get("coros_sync_job") or {}).get("status") or "failed"


def list_activity_sync_targets(session, *, exclude: set[UUID]) -> list[UUID]:
    """Profils dont les activités sont relues toutes les 15 minutes.

    Il faut une connexion active, la synchro automatique non désactivée
    et l'import initial terminé (sinon la synchro complète s'en charge).
    """

    statement = (
        select(AthleteProfile.id, IntegrationConnection.config)
        .join(User, User.id == AthleteProfile.user_id)
        .join(
            IntegrationConnection,
            IntegrationConnection.athlete_profile_id == AthleteProfile.id,
        )
        .where(
            User.active.is_(True),
            IntegrationConnection.provider == PROVIDER,
            IntegrationConnection.enabled.is_(True),
            IntegrationConnection.encrypted_secret.is_not(None),
        )
        .order_by(User.created_at)
    )
    targets = []
    for profile_id, config in session.execute(statement):
        config = config or {}
        if profile_id in exclude:
            continue
        if int(config.get("sync_interval_hours", 12)) <= 0:
            continue
        if not config.get("coros_initial_import_completed"):
            continue
        targets.append(profile_id)
    return targets


def sync_coros_activities(profile_id: UUID, *, now: datetime | None = None) -> str:
    """Relit les activités récentes, sous le même verrou que la synchro complète."""

    from opencoach.services.coros_activities_sync import run_coros_activities_sync

    if now is None:
        now = datetime.now(timezone.utc).replace(tzinfo=None)
    job_id = uuid4()
    with SessionLocal() as session:
        if not _acquire_lock(session, profile_id=profile_id, job_id=job_id, now=now):
            return "busy"
    try:
        return run_coros_activities_sync(profile_id)
    finally:
        with SessionLocal() as session:
            lock = session.get(CorosSyncLock, profile_id)
            if lock is not None and lock.job_id == str(job_id):
                session.delete(lock)
                session.commit()


def main() -> int:
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    with SessionLocal() as session:
        targets = list_due_targets(session, now=now)
        activity_targets = list_activity_sync_targets(
            session,
            exclude={target.athlete_profile_id for target in targets},
        )

    for profile_id in activity_targets:
        status = sync_coros_activities(profile_id, now=now)
        print(f"[INFO] Activités COROS de {profile_id} : {status}.")
        _notify_result(profile_id, status)

    if not targets:
        print("[INFO] Aucune synchronisation COROS complète à effectuer.")
        _run_watchdog()
        return 0

    print(f"[INFO] {len(targets)} profil(s) COROS éligible(s).")
    failures = 0
    for target in targets:
        print(f"[INFO] Synchronisation COROS du profil {target.athlete_profile_id}.")
        status = sync_coros_profile(target.athlete_profile_id, now=now)
        if status in {"busy", "missing"}:
            if status == "busy":
                print(f"[INFO] Import déjà actif pour {target.athlete_profile_id}.")
            continue
        if status != "success":
            failures += 1
            print(f"[ERREUR] Synchronisation COROS en échec pour {target.athlete_profile_id}.")
        else:
            print(f"[OK] Synchronisation COROS terminée pour {target.athlete_profile_id}.")
        _notify_result(target.athlete_profile_id, status)

    _run_watchdog()
    return 1 if failures else 0


def _notify_result(profile_id: UUID, status: str) -> None:
    """Alerte au premier échec (connexion expirée ou erreur)."""

    from opencoach.services.sync_watchdog import notify_coros_sync_result

    try:
        with SessionLocal() as session:
            profile = session.get(AthleteProfile, profile_id)
            connection = session.scalar(select(IntegrationConnection).where(
                IntegrationConnection.athlete_profile_id == profile_id,
                IntegrationConnection.provider == PROVIDER,
            ))
            if profile is None or profile.user_id is None:
                return
            notify_coros_sync_result(
                session,
                user_id=profile.user_id,
                status=status,
                connection_disabled=(
                    status == "expired"
                    or (connection is not None and not connection.enabled)
                ),
            )
    except Exception as exc:  # noqa: BLE001
        print(f"[AVERTISSEMENT] Alerte de synchro COROS impossible : {exc}")


def _run_watchdog() -> None:
    from opencoach.services.birthday import send_birthday_wishes_safely
    from opencoach.services.personal_records import send_record_notifications_safely
    from opencoach.services.race_eve import send_race_eve_notifications_safely
    from opencoach.services.endurance import update_endurance_safely
    from opencoach.services.noon_checkin_reminder import (
        send_noon_checkin_reminders_safely,
    )
    from opencoach.services.nutrition_expiry import (
        send_expiry_reminders_safely,
    )
    from opencoach.services.documents import send_document_alerts_safely
    from opencoach.services.newcomer_nudge import send_newcomer_nudges_safely
    from opencoach.services.pps import send_pps_alerts_safely
    from opencoach.services.monitoring import send_heartbeat_safely
    from opencoach.services.reminders import send_due_reminders_safely
    from opencoach.services.server_health_alerts import notify_server_health_safely
    from opencoach.services.sync_watchdog import run_watchdog_safely
    from opencoach.services.year_souvenir import send_year_souvenirs_safely

    with SessionLocal() as session:
        run_watchdog_safely(session)
        # Tâche lancée toutes les 15 minutes : elle porte aussi le rappel
        # de ressenti de midi (envoyé une fois, entre 12 h et 13 h).
        send_noon_checkin_reminders_safely(session)
        send_expiry_reminders_safely(session)
        send_year_souvenirs_safely(session)
        send_birthday_wishes_safely(session)
        send_record_notifications_safely(session)
        send_race_eve_notifications_safely(session)
        send_pps_alerts_safely(session)
        send_document_alerts_safely(session)
        send_due_reminders_safely(session)
        send_newcomer_nudges_safely(session)
        notify_server_health_safely(session)
        update_endurance_safely(session)
        send_heartbeat_safely(session)


if __name__ == "__main__":
    from opencoach.services.problem_log import run_logged_task

    raise SystemExit(run_logged_task("Synchronisation COROS", main))
