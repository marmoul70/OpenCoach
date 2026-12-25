"""Santé du serveur (Administration → Santé du serveur), en lecture seule.

Rassemble en un coup d'œil ce qui fait tourner OpenCoach : la machine
(disque, mémoire, charge), la base, les sauvegardes, les tâches planifiées,
les synchros des montres, le journal, l'accès internet et le calcul des
parcours. Chaque contrôle donne un état (``ok``, ``warning``, ``error``,
``muted`` = sans objet) et une phrase simple ; rien n'est modifié.
"""

from __future__ import annotations

import os
import shutil
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import IntegrationConnection
from opencoach.database.models.problem_report import ProblemReport

# Heure de démarrage du serveur : posée au chargement du module.
STARTED_AT = time.time()

_RANK = {"muted": 0, "ok": 1, "warning": 2, "error": 3}

# Fréquence attendue des synchros : COROS toutes les 15 min, Intervals
# toutes les heures environ. Au-delà, on prévient ; bien au-delà, erreur.
_SYNC_LIMITS = {
    "coros": (timedelta(hours=2), timedelta(hours=24)),
    "intervals": (timedelta(hours=6), timedelta(hours=36)),
}
_PROVIDER_LABELS = {"coros": "COROS", "intervals": "Intervals.icu"}


@dataclass(frozen=True, slots=True)
class Check:
    id: str
    label: str
    status: str
    detail: str
    group: str


@dataclass
class HealthReaders:
    """Accès au système, remplaçables en test."""

    now: Callable[[], datetime] = lambda: datetime.now(timezone.utc)
    disk_usage: Callable[[Path], Any] = shutil.disk_usage
    meminfo: Callable[[], dict[str, int]] = field(default=lambda: _read_meminfo())
    loadavg: Callable[[], tuple[float, float, float]] = os.getloadavg
    cpu_count: Callable[[], int] = lambda: os.cpu_count() or 1
    machine_uptime: Callable[[], float | None] = field(default=lambda: _read_uptime())
    tasks: Callable[[], list[dict]] = field(default=lambda: _read_tasks())
    backups: Callable[[], list[Any]] = field(default=lambda: _read_backups())
    export_status: Callable[[], dict | None] = field(default=lambda: _read_export_status())
    drill_status: Callable[[], dict | None] = field(default=lambda: _read_drill_status())
    backup_status: Callable[[], dict | None] = field(default=lambda: _read_backup_status())
    tunnel: Callable[[], dict | None] = field(default=lambda: _read_tunnel())
    brouter: Callable[[], bool] = field(default=lambda: _brouter_answers())
    code_root: Callable[[], Path] = lambda: Path(__file__).resolve().parents[3]


def _read_meminfo() -> dict[str, int]:
    values: dict[str, int] = {}
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            name, _, rest = line.partition(":")
            number = rest.strip().split(" ")[0]
            if number.isdigit():
                values[name] = int(number) * 1024
    except OSError:
        return {}
    return values


def _read_uptime() -> float | None:
    try:
        return float(Path("/proc/uptime").read_text().split()[0])
    except (OSError, ValueError, IndexError):
        return None


def _read_tasks() -> list[dict]:
    from opencoach.api.tasks import get_automated_tasks

    return list(get_automated_tasks().get("tasks", []))


def _read_backups() -> list[Any]:
    from opencoach.backup.service import BackupService

    return BackupService().list_backups()


def _read_backup_status() -> dict | None:
    import json

    from opencoach.database.session import PROJECT_ROOT

    path = PROJECT_ROOT / "data" / "backups" / "backup-status.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _read_drill_status() -> dict | None:
    from opencoach.backup.drill import read_drill_status

    return read_drill_status()


def _read_export_status() -> dict | None:
    from opencoach.backup.export import read_export_status

    return read_export_status()


def _read_tunnel() -> dict | None:
    from opencoach.services import tunnel

    return tunnel.status()


def _brouter_answers() -> bool:
    import httpx

    from opencoach.integrations.route_planner import _local_url

    try:
        httpx.get(_local_url(), timeout=1.5)
    except httpx.HTTPError:
        return False
    return True


def _database_path() -> Path | None:
    from opencoach.database.session import engine

    database = engine.url.database
    if engine.url.get_backend_name() != "sqlite" or not database or database == ":memory:":
        return None
    return Path(database)


# --- Mise en forme ----------------------------------------------------------

def readable_size(size: float) -> str:
    """« 1,2 Go », « 340 Mo » : comme on le dit."""

    for unit, factor in (("To", 1024**4), ("Go", 1024**3), ("Mo", 1024**2), ("Ko", 1024)):
        if size >= factor:
            value = size / factor
            text = f"{value:.1f}" if value < 10 else f"{value:.0f}"
            return f"{text.replace('.', ',')} {unit}"
    return f"{int(size)} o"


def readable_age(delta: timedelta) -> str:
    """« il y a 12 min », « il y a 3 h », « il y a 2 jours »."""

    minutes = int(delta.total_seconds() // 60)
    if minutes < 1:
        return "à l’instant"
    if minutes < 60:
        return f"il y a {minutes} min"
    hours = minutes // 60
    if hours < 48:
        return f"il y a {hours} h"
    return f"il y a {hours // 24} jours"


def readable_duration(seconds: float) -> str:
    """« 3 jours 4 h », « 5 h 12 », « 8 min »."""

    minutes = int(seconds // 60)
    if minutes < 1:
        return "moins d’une minute"
    hours, minutes = divmod(minutes, 60)
    days, hours = divmod(hours, 24)
    if days:
        return f"{days} jour{'s' if days > 1 else ''} {hours} h"
    if hours:
        return f"{hours} h {minutes:02d}"
    return f"{minutes} min"


def _aware(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _safely(reader: Callable[[], Any], default: Any = None) -> Any:
    try:
        return reader()
    except Exception:  # noqa: BLE001 - une mesure en échec ne cache pas les autres
        return default


# --- Contrôles --------------------------------------------------------------

def _disk_check(usage: Any) -> Check:
    if usage is None:
        return Check("disk", "Disque", "muted", "Espace disque illisible.", "machine")
    percent = usage.used / usage.total * 100 if usage.total else 0
    free = readable_size(usage.free)
    if percent >= 95:
        return Check("disk", "Disque", "error", f"Presque plein : {free} libres. Fais de la place avant que la base ne puisse plus écrire.", "machine")
    if percent >= 85:
        return Check("disk", "Disque", "warning", f"{free} libres seulement : pense à faire de la place.", "machine")
    return Check("disk", "Disque", "ok", f"{free} libres.", "machine")


def _memory_check(meminfo: dict[str, int]) -> Check:
    total, available = meminfo.get("MemTotal"), meminfo.get("MemAvailable")
    if not total or available is None:
        return Check("memory", "Mémoire", "muted", "Mémoire illisible.", "machine")
    percent = (total - available) / total * 100
    detail = f"{readable_size(available)} disponibles sur {readable_size(total)}."
    if percent >= 95:
        return Check("memory", "Mémoire", "error", "Presque toute la mémoire est prise : le serveur risque de ralentir. " + detail, "machine")
    if percent >= 85:
        return Check("memory", "Mémoire", "warning", "Mémoire bien remplie. " + detail, "machine")
    return Check("memory", "Mémoire", "ok", detail, "machine")


def _load_check(load: tuple[float, float, float] | None, cpus: int) -> Check:
    if load is None:
        return Check("load", "Processeur", "muted", "Charge illisible.", "machine")
    per_cpu = load[1] / max(cpus, 1)
    detail = f"Charge sur 5 min : {load[1]:.2f}".replace(".", ",") + f" pour {cpus} cœur{'s' if cpus > 1 else ''}."
    if per_cpu >= 2:
        return Check("load", "Processeur", "error", "Le processeur est débordé. " + detail, "machine")
    if per_cpu >= 1:
        return Check("load", "Processeur", "warning", "Le processeur travaille beaucoup. " + detail, "machine")
    return Check("load", "Processeur", "ok", detail, "machine")


def _backup_check(backups: list[Any] | None, now: datetime, status: dict | None = None) -> Check:
    if status and status.get("status") == "failed":
        executed = _parse_moment(status.get("executed_at"))
        latest_at = _aware(backups[0].created_at) if backups else None
        if executed is not None and (latest_at is None or executed > latest_at):
            return Check(
                "backup", "Sauvegarde", "error",
                "La dernière sauvegarde a échoué : " + str(status.get("error") or "regarde le Journal.")[:200], "data",
            )
    if backups is None:
        return Check("backup", "Sauvegarde", "muted", "Dossier des sauvegardes illisible.", "data")
    if not backups:
        return Check("backup", "Sauvegarde", "error", "Aucune sauvegarde sur le serveur : lance-en une depuis Sauvegardes.", "data")
    latest = backups[0]
    age = now - _aware(latest.created_at)
    detail = f"Dernière {readable_age(age)} ({readable_size(latest.size_bytes)}), {len(backups)} gardée{'s' if len(backups) > 1 else ''}."
    if age > timedelta(hours=72):
        return Check("backup", "Sauvegarde", "error", "La sauvegarde de la nuit ne passe plus. " + detail, "data")
    if age > timedelta(hours=36):
        return Check("backup", "Sauvegarde", "warning", "La dernière sauvegarde date un peu. " + detail, "data")
    if status and status.get("verified") and status.get("filename") == getattr(latest, "filename", None):
        detail += " Vérifiée : elle se relit."
    return Check("backup", "Sauvegarde", "ok", detail, "data")


def _parse_moment(raw: Any) -> datetime | None:
    try:
        return _aware(datetime.fromisoformat(str(raw))) if raw else None
    except ValueError:
        return None


def _export_check(status: dict | None) -> Check:
    if not status:
        return Check("export", "Copie vers le NAS", "muted", "Pas de copie externe réglée.", "data")
    if status.get("status") == "error":
        return Check("export", "Copie vers le NAS", "warning", "La dernière copie a échoué : regarde dans Sauvegardes.", "data")
    return Check("export", "Copie vers le NAS", "ok", "Dernière copie réussie.", "data")


def _database_check(path: Path | None) -> Check:
    if path is None or not path.exists():
        return Check("database", "Base de données", "muted", "Base non trouvée sur le disque.", "data")
    size = path.stat().st_size
    wal = path.with_name(path.name + "-wal")
    extra = f", journal {readable_size(wal.stat().st_size)}" if wal.exists() and wal.stat().st_size > 0 else ""
    return Check("database", "Base de données", "ok", f"{readable_size(size)}{extra}.", "data")


def _tasks_check(tasks: list[dict] | None) -> Check:
    if tasks is None:
        return Check("tasks", "Tâches automatiques", "muted", "Tâches illisibles (systemd ne répond pas).", "services")
    if not tasks:
        return Check("tasks", "Tâches automatiques", "warning", "Aucune tâche planifiée trouvée.", "services")
    failed = [task for task in tasks if task.get("status") == "error"]
    stopped = [task for task in tasks if task.get("status") == "inactive"]
    names = lambda items: ", ".join(str(item.get("label") or item.get("name") or "?") for item in items[:3])  # noqa: E731
    if failed:
        return Check("tasks", "Tâches automatiques", "error", f"En échec : {names(failed)}.", "services")
    if stopped:
        return Check("tasks", "Tâches automatiques", "warning", f"Arrêtées : {names(stopped)}.", "services")
    return Check("tasks", "Tâches automatiques", "ok", f"{len(tasks)} tâches, toutes passées sans erreur.", "services")


def _sync_checks(db: Session, now: datetime) -> list[Check]:
    from opencoach.services.coros_activities_sync import last_activities_sync_at

    # Synchro la plus récente par fournisseur : la complète (``last_synced_at``) ou,
    # pour COROS, celle des sorties toutes les 15 minutes (gardée dans ``config``),
    # comme le garde-fou des synchros.
    latest: dict[str, datetime | None] = {}
    for provider, synced_at, config in db.execute(
        select(IntegrationConnection.provider, IntegrationConnection.last_synced_at, IntegrationConnection.config)
        .where(IntegrationConnection.enabled.is_(True))
    ).all():
        moments = [moment for moment in (synced_at, last_activities_sync_at(config) if provider == "coros" else None) if moment]
        if latest.get(provider) is not None:
            moments.append(latest[provider])
        latest[provider] = max(moments) if moments else None
    checks: list[Check] = []
    for provider, last in sorted(latest.items()):
        label = f"Synchro {_PROVIDER_LABELS.get(provider, provider)}"
        warn, fail = _SYNC_LIMITS.get(provider, (timedelta(hours=6), timedelta(hours=48)))
        last = _aware(last)
        if last is None:
            checks.append(Check(f"sync-{provider}", label, "warning", "Jamais synchronisé.", "services"))
            continue
        age = now - last
        detail = f"Dernière {readable_age(age)}."
        status = "error" if age > fail else "warning" if age > warn else "ok"
        if status != "ok":
            detail = "Les nouvelles données n’arrivent plus. " + detail
        checks.append(Check(f"sync-{provider}", label, status, detail, "services"))
    return checks


def _journal_check(db: Session, now: datetime) -> Check:
    since = (now - timedelta(hours=24)).replace(tzinfo=None)
    errors = db.scalar(
        select(func.count()).select_from(ProblemReport).where(
            ProblemReport.level == "error",
            ProblemReport.resolved_at.is_(None),
            ProblemReport.last_seen_at >= since,
        )
    ) or 0
    if errors:
        plural = "s" if errors > 1 else ""
        return Check("journal", "Journal", "warning", f"{errors} erreur{plural} non traitée{plural} depuis hier : ouvre le Journal.", "services")
    return Check("journal", "Journal", "ok", "Aucune erreur nouvelle depuis hier.", "services")


def _tunnel_check(state: dict | None) -> Check:
    if not state or not state.get("installed"):
        return Check("tunnel", "Accès internet", "muted", "Tunnel Cloudflare non installé.", "services")
    if state.get("connected"):
        return Check("tunnel", "Accès internet", "ok", "Tunnel Cloudflare connecté.", "services")
    if state.get("legacy_active"):
        return Check("tunnel", "Accès internet", "ok", "Ancien tunnel Cloudflare actif.", "services")
    if not state.get("has_token"):
        return Check("tunnel", "Accès internet", "muted", "Pas de jeton : accès depuis la maison seulement.", "services")
    return Check("tunnel", "Accès internet", "error", "Le tunnel ne se connecte pas : OpenCoach n’est plus joignable de l’extérieur.", "services")


def _drill_check(status: dict | None, now: datetime) -> Check:
    label = "Exercice de restauration"
    if not status:
        return Check("drill", label, "muted", "Premier exercice après la prochaine sauvegarde de la nuit.", "backup")
    try:
        last = _aware(datetime.fromisoformat(str(status.get("executed_at"))))
    except ValueError:
        last = None
    age = f" {readable_age(now - last)}" if last else ""
    if status.get("status") != "success":
        return Check("drill", label, "error", f"Échec{age} : {status.get('error') or 'cause inconnue'}.", "backup")
    if last is None or now - last > timedelta(days=9):
        return Check("drill", label, "warning", f"Dernier exercice réussi{age} : il devrait avoir lieu chaque semaine.", "backup")
    counts = status.get("counts") or {}
    detail = f"Sauvegarde restaurée{age}"
    if counts.get("activities") is not None:
        detail += f" ({counts['activities']} sorties relues)"
    return Check("drill", label, "ok", detail + ".", "backup")


def _monitoring_check(db: Session, now: datetime) -> Check:
    from opencoach.services.monitoring import stored

    row = stored(db)
    if row is None or not row.encrypted_heartbeat_url:
        return Check(
            "monitoring", "Surveillance externe", "warning",
            "Personne n'est prévenu si la machine s'arrête : règle une pulsation dans Surveillance.", "services",
        )
    last = _aware(row.heartbeat_at)
    if row.heartbeat_error and (last is None or now - last > timedelta(minutes=45)):
        return Check("monitoring", "Surveillance externe", "warning", row.heartbeat_error, "services")
    if last is None:
        return Check("monitoring", "Surveillance externe", "muted", "Première pulsation attendue sous 15 min.", "services")
    return Check(
        "monitoring", "Surveillance externe", "ok", f"Dernière pulsation {readable_age(now - last)}.", "services",
    )


def _release_check(code_root: Path | None) -> Check:
    """Le serveur doit tourner sur une version figée (scripts/deploy-backend.sh), pas sur le dépôt."""

    if code_root is None:
        return Check("release", "Code en service", "muted", "Emplacement du code illisible.", "services")
    if code_root.parent.name == "releases":
        return Check(
            "release", "Code en service", "ok",
            f"Version figée {code_root.name} : retour arrière possible (scripts/rollback-backend.sh).", "services",
        )
    return Check(
        "release", "Code en service", "warning",
        "Le serveur exécute le dossier de développement. Lance une fois "
        "« sudo ./scripts/bootstrap/install-services.sh » après une mise en production.",
        "services",
    )


def _brouter_check(answers: bool | None) -> Check:
    if answers:
        return Check("brouter", "Calcul des parcours", "ok", "BRouter répond sur le serveur.", "services")
    return Check("brouter", "Calcul des parcours", "warning", "BRouter ne répond pas : les parcours passent par le service public, plus lent.", "services")


# --- Assemblage -------------------------------------------------------------

def server_health(db: Session, readers: HealthReaders | None = None) -> dict[str, Any]:
    readers = readers or HealthReaders()
    now = readers.now()
    data_dir = (_database_path() or Path.cwd()).parent

    usage = _safely(lambda: readers.disk_usage(data_dir))
    meminfo = _safely(readers.meminfo, {}) or {}
    load = _safely(readers.loadavg)
    cpus = _safely(readers.cpu_count, 1) or 1

    checks = [
        _disk_check(usage),
        _memory_check(meminfo),
        _load_check(load, cpus),
        _database_check(_safely(_database_path)),
        _backup_check(_safely(readers.backups), now, _safely(readers.backup_status)),
        _export_check(_safely(readers.export_status)),
        _drill_check(_safely(readers.drill_status), now),
        _tasks_check(_safely(readers.tasks)),
        *_safely(lambda: _sync_checks(db, now), []),
        _safely(lambda: _journal_check(db, now), Check("journal", "Journal", "muted", "Journal illisible.", "services")),
        _tunnel_check(_safely(readers.tunnel)),
        _brouter_check(_safely(readers.brouter, False)),
        _release_check(_safely(readers.code_root)),
        _safely(
            lambda: _monitoring_check(db, now),
            Check("monitoring", "Surveillance externe", "muted", "Réglage illisible.", "services"),
        ),
    ]
    overall = max((check.status for check in checks), key=_RANK.__getitem__, default="ok")
    problems = [check for check in checks if check.status in {"warning", "error"}]

    machine_uptime = _safely(readers.machine_uptime)
    total, available = meminfo.get("MemTotal"), meminfo.get("MemAvailable")
    return {
        "status": "ok" if overall == "muted" else overall,
        "headline": _headline(problems),
        "checked_at": now.isoformat(),
        "version": _version(),
        "server_uptime": readable_duration(time.time() - STARTED_AT),
        "machine_uptime": readable_duration(machine_uptime) if machine_uptime else None,
        "gauges": [
            gauge for gauge in (
                _gauge("disk", "Disque", usage.used, usage.total) if usage else None,
                _gauge("memory", "Mémoire", total - available, total) if total and available is not None else None,
                {"id": "load", "label": "Processeur", "percent": min(100, round(load[1] / cpus * 100)),
                 "detail": f"{load[1]:.2f}".replace(".", ",") + f" / {cpus}"} if load else None,
            ) if gauge
        ],
        "checks": [_as_dict(check) for check in checks],
    }


def _as_dict(check: Check) -> dict[str, str]:
    return {"id": check.id, "label": check.label, "status": check.status, "detail": check.detail, "group": check.group}


def _gauge(gauge_id: str, label: str, used: float, total: float) -> dict[str, Any]:
    percent = round(used / total * 100) if total else 0
    return {"id": gauge_id, "label": label, "percent": percent, "detail": f"{readable_size(used)} / {readable_size(total)}"}


def _headline(problems: list[Check]) -> str:
    errors = [check for check in problems if check.status == "error"]
    if errors:
        return f"À régler : {', '.join(check.label.lower() for check in errors[:3])}."
    if problems:
        return f"À surveiller : {', '.join(check.label.lower() for check in problems[:3])}."
    return "Tout fonctionne."


def _version() -> str | None:
    try:
        return Path(__file__).resolve().parents[3].joinpath("VERSION").read_text().strip()
    except OSError:
        return None
