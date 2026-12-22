"""Prévient les administrateurs quand la machine va mal.

Porté par la tâche COROS des 15 minutes. Seuls les contrôles qui n'ont
pas déjà leur propre alerte : disque (à surveiller ou presque plein),
mémoire et processeur saturés, tunnel qui ne se connecte plus. Les
synchros, la sauvegarde, les tâches et le journal ont déjà leur
notification. Un même contrôle prévient au plus une fois par 24 h, et
de nouveau tout de suite s'il passe d'« à surveiller » à « en erreur ».
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

from opencoach.database.session import PROJECT_ROOT
from opencoach.services import server_health as health

HEALTH_KIND = "server_health"
HEALTH_URL = "/admin?section=health"
REPEAT_AFTER = timedelta(hours=24)
STATE_PATH = PROJECT_ROOT / "data" / "notifications" / "server-health-alerts.json"

# Contrôle → états qui préviennent.
ALERTED = {
    "disk": {"warning", "error"},
    "memory": {"error"},
    "load": {"error"},
    "tunnel": {"error"},
}


def _read_state(path: Path) -> dict[str, dict[str, str]]:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return {str(key): value for key, value in raw.items() if isinstance(value, dict)} if isinstance(raw, dict) else {}


def _write_state(path: Path, state: dict[str, dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    temporary.replace(path)


def machine_checks(readers: health.HealthReaders) -> list[health.Check]:
    """Les seuls contrôles lus ici : rapides, sans appel réseau."""

    data_dir = (health._safely(health._database_path) or Path.cwd()).parent
    return [
        health._disk_check(health._safely(lambda: readers.disk_usage(data_dir))),
        health._memory_check(health._safely(readers.meminfo, {}) or {}),
        health._load_check(health._safely(readers.loadavg), health._safely(readers.cpu_count, 1) or 1),
        health._tunnel_check(health._safely(readers.tunnel)),
    ]


def due_alerts(
    checks: list[health.Check], state: dict[str, dict[str, str]], now: datetime
) -> tuple[list[health.Check], dict[str, dict[str, str]]]:
    """Contrôles à signaler et nouvel état (un contrôle revenu à la normale est oublié)."""

    due: list[health.Check] = []
    next_state = dict(state)
    for check in checks:
        if check.id not in ALERTED:
            continue
        if check.status not in ALERTED[check.id]:
            next_state.pop(check.id, None)
            continue
        previous = state.get(check.id)
        worse = previous is not None and previous.get("status") == "warning" and check.status == "error"
        try:
            last = datetime.fromisoformat(previous["at"]) if previous else None
        except (KeyError, ValueError):
            last = None
        if last is None or worse or now - last >= REPEAT_AFTER:
            due.append(check)
            next_state[check.id] = {"status": check.status, "at": now.isoformat()}
    return due, next_state


def alert_message(checks: list[health.Check]) -> tuple[str, str]:
    errors = [check for check in checks if check.status == "error"]
    if len(checks) == 1:
        check = checks[0]
        title = f"{check.label} : {'problème' if errors else 'à surveiller'}"
        return title, check.detail
    title = "Le serveur OpenCoach a besoin de toi" if errors else "Serveur OpenCoach à surveiller"
    return title, " ".join(f"{check.label} : {check.detail}" for check in checks)


def notify_server_health(
    session: Session,
    *,
    readers: health.HealthReaders | None = None,
    state_path: Path | None = None,
) -> int:
    """Renvoie le nombre de contrôles signalés."""

    from opencoach.services.push_notification import PushNotificationService

    readers = readers or health.HealthReaders()
    path = state_path or STATE_PATH
    state = _read_state(path)
    due, next_state = due_alerts(machine_checks(readers), state, readers.now())
    if next_state != state:
        # Écrit avant l'envoi : un envoi en échec ne recommence pas toutes les 15 minutes.
        _write_state(path, next_state)
    if not due:
        return 0
    title, body = alert_message(due)
    PushNotificationService(session).send_admin_alert(kind=HEALTH_KIND, title=title, body=body, url=HEALTH_URL)
    session.commit()
    return len(due)


def notify_server_health_safely(session: Session) -> None:
    try:
        notify_server_health(session)
    except Exception as error:  # noqa: BLE001 - une alerte ne bloque jamais la synchro
        session.rollback()
        print(f"[AVERTISSEMENT] Santé du serveur non vérifiée : {error}")
