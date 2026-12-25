#!/usr/bin/env python3

from __future__ import annotations

import json

from datetime import (
    datetime,
    timezone,
)
from pathlib import Path

from opencoach.backup import (
    BackupService,
)
from opencoach.backup.verify import (
    BackupVerificationError,
    verify_backup,
)
from opencoach.backup.export import (
    BackupExportError,
    run_export,
)
from opencoach.database.session import (
    PROJECT_ROOT,
    SessionLocal,
)
from opencoach.services.push_notification import (
    PushNotificationService,
)
from opencoach.services.system_notification_state import (
    SystemNotificationState,
)


STATUS_PATH = (
    PROJECT_ROOT
    / "data"
    / "backups"
    / "backup-status.json"
)


def write_status(
    *,
    status: str,
    filename: str | None,
    error: str | None,
    verified: bool = False,
) -> None:
    STATUS_PATH.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    payload = {
        "status": status,
        "executed_at": (
            datetime.now(
                timezone.utc
            ).isoformat()
        ),
        "filename": filename,
        "error": error,
        "verified": verified,
    }

    temporary = STATUS_PATH.with_suffix(
        ".tmp"
    )

    temporary.write_text(
        json.dumps(
            payload,
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )

    temporary.replace(
        STATUS_PATH
    )


def main() -> None:
    service = BackupService()

    try:
        backup = (
            service.create_backup()
        )
        try:
            verify_backup(backup.path)
        except BackupVerificationError as exc:
            # Une archive qui ne se relit pas ne doit pas servir à une restauration.
            backup.path.unlink(missing_ok=True)
            raise RuntimeError(
                f"La sauvegarde {backup.filename} ne se relit pas : {exc}."
            ) from exc

    except Exception as exc:
        write_status(
            status="failed",
            filename=None,
            error=str(exc),
        )

        notification_state = (
            SystemNotificationState()
        )

        if notification_state.should_notify(
            "backup"
        ):
            try:
                with SessionLocal() as session:
                    PushNotificationService(
                        session
                    ).send_system_backup_error(
                        title=(
                            "Sauvegarde OpenCoach"
                        ),
                        body=(
                            "La sauvegarde automatique "
                            "a échoué."
                        ),
                        url="/admin?section=backup",
                    )

                notification_state.mark_failed(
                    "backup"
                )

            except Exception as notification_exc:
                print(
                    "AVERTISSEMENT notification Push : "
                    f"{notification_exc}"
                )

        print(
            "ERREUR sauvegarde OpenCoach : "
            f"{exc}"
        )

        raise

    write_status(
        status="success",
        filename=backup.filename,
        error=None,
        verified=True,
    )

    SystemNotificationState().mark_success(
        "backup"
    )

    print(
        "Sauvegarde créée et vérifiée : "
        f"{backup.path}"
    )

    ping_monitoring()

    restore_drill(backup.path)

    export_copy(backup.path)


def restore_drill(path: Path) -> None:
    """Une fois par semaine, la sauvegarde est restaurée pour de vrai dans un dossier temporaire."""

    from opencoach.backup.drill import run_drill_if_due

    def notify(message: str) -> None:
        try:
            with SessionLocal() as session:
                PushNotificationService(session).send_system_backup_error(
                    title="Exercice de restauration",
                    body=f"La sauvegarde ne s'est pas restaurée : {message}.",
                    url="/admin?section=health",
                )
        except Exception as exc:  # noqa: BLE001
            print(f"AVERTISSEMENT notification Push : {exc}")

    try:
        result = run_drill_if_due(path, notify=notify)
    except Exception as exc:  # noqa: BLE001
        print(f"AVERTISSEMENT exercice de restauration : {exc}")
        return
    if result is not None:
        print(f"Exercice de restauration réussi en {result.seconds:.0f} s : {result.counts}")


def ping_monitoring() -> None:
    """Pulsation « sauvegarde » vers le service externe ; jamais bloquante."""

    try:
        from opencoach.services.monitoring import ping_backup

        with SessionLocal() as session:
            ping_backup(session)
    except Exception as exc:  # noqa: BLE001
        print(f"AVERTISSEMENT pulsation de surveillance : {exc}")


def export_copy(path: Path) -> None:
    """Copie vers le dossier externe (NAS) ; un échec ne fait pas échouer la sauvegarde."""

    notification_state = SystemNotificationState()
    try:
        with SessionLocal() as session:
            result = run_export(path, session)
    except BackupExportError as exc:
        print(f"ERREUR copie de la sauvegarde : {exc}")
        if notification_state.should_notify("backup_export"):
            try:
                with SessionLocal() as session:
                    PushNotificationService(session).send_system_backup_error(
                        title="Copie de la sauvegarde",
                        body=f"La copie vers le NAS a échoué : {exc}",
                        url="/admin?section=backup",
                    )
                notification_state.mark_failed("backup_export")
            except Exception as notification_exc:
                print(f"AVERTISSEMENT notification Push : {notification_exc}")
        return
    if result is not None:
        notification_state.mark_success("backup_export")
        where = result.path or f"{result.destination}\\{result.filename}"
        print(f"Sauvegarde copiée : {where} ({result.deleted} ancienne(s) supprimée(s))")


if __name__ == "__main__":
    from opencoach.services.problem_log import run_logged_task

    raise SystemExit(run_logged_task("Sauvegarde", main))
