"""Journal des problèmes, lu dans Administration → Journal.

Trois sources alimentent la même table ``problem_reports`` :

- le serveur : erreurs et avertissements des journaux Python, exceptions
  non prévues et réponses en échec (``api/problem_middleware.py``) ;
- les tâches planifiées (``run_logged_task``) ;
- le navigateur (``POST /api/problems/browser``).

Règles : écrire dans le journal ne doit jamais gêner l'application
(écriture dans un fil à part, aucune exception propagée) et aucun secret
n'y est conservé (``redact``).
"""

from __future__ import annotations

import atexit
import hashlib
import logging
import queue
import re
import sys
import threading
import traceback
from collections.abc import Callable
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

RETENTION = timedelta(days=60)
MAX_ROWS = 500
MAX_DETAIL = 8000
MAX_QUEUE = 200
FLUSH_TIMEOUT = 10.0

SOURCES = ("server", "task", "browser")
LEVELS = ("error", "warning", "refused")

# Mis à False par la suite de tests : elle n'écrit jamais dans la vraie base.
ENABLED = True


@dataclass(frozen=True, slots=True)
class Problem:
    source: str
    level: str
    title: str
    location: str | None = None
    detail: str | None = None


# Requête ou tâche en cours : donne un lieu aux messages de journal et
# évite de noter deux fois le même échec (journal puis réponse 5xx).
current_context: ContextVar[dict | None] = ContextVar("problem_context", default=None)


# ------------------------------------------------------------------
# Nettoyage
# ------------------------------------------------------------------

_SECRET_NAMES = (
    r"[\w-]*(?:password|passwd|secret[\w-]*|token|authorization|api[_-]?key|cookie|pin|code_verifier)"
)
_REDACTIONS = (
    # Valeurs d'une requête SQL ou d'un champ refusé : données de l'athlète.
    (re.compile(r"\[parameters: .*\]"), "[parameters: masqué]"),
    (re.compile(r"input_value=.*?(?=, input_type=)"), "input_value=[masqué]"),
    (re.compile(r"(?i)\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{6,}"), r"\1 [masqué]"),
    # « token=… », « "password": "…" » ; jamais la suite de la ligne.
    (
        re.compile(
            rf"(?i)(\b{_SECRET_NAMES}[\"']?\s*[=:]\s*)(\"[^\"]*\"|'[^']*'|[^\s,;&)}}\]]+)"
        ),
        r"\1[masqué]",
    ),
    # Paramètres d'adresse : ville, coordonnées, jetons…
    (re.compile(r"(https?://[^\s?\"'<>]+)\?[^\s\"'<>]+"), r"\1?[masqué]"),
    (re.compile(r"(https?://)[^\s/@]+@"), r"\1[masqué]@"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[e-mail]"),
    (re.compile(r"/api/calendar/feed/[^\s\"'/]+"), "/api/calendar/feed/[masqué]"),
)
_LONG_TOKEN = re.compile(r"\b[A-Za-z0-9_-]{32,}\b")


def _mask_long_token(match: re.Match[str]) -> str:
    value = match.group(0)
    # Un nom de fonction est long mais sans chiffre ; un UUID reste utile.
    if not any(char.isdigit() for char in value) or _UUID.fullmatch(value):
        return value
    return "[masqué]"


_UUID = re.compile(
    r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
)


def redact(text: str) -> str:
    """Masque mots de passe, jetons, e-mails et paramètres d'adresse."""

    for pattern, replacement in _REDACTIONS:
        text = pattern.sub(replacement, text)
    return _LONG_TOKEN.sub(_mask_long_token, text)


def _clean(text: str | None, limit: int) -> str | None:
    if not text or not text.strip():
        return None
    value = redact(text.strip())
    if len(value) <= limit:
        return value
    # La fin d'une trace dit l'erreur, le début dit d'où elle part.
    head = limit // 4
    return f"{value[:head]}\n[…]\n{value[-(limit - head - 5):]}"


def fingerprint(problem: Problem) -> str:
    """Même problème = même source, lieu et message, aux nombres près."""

    text = "|".join((problem.source, problem.location or "", problem.title))
    text = _UUID.sub("#", text)
    text = re.sub(r"\d+", "#", text)
    return hashlib.sha256(text.encode()).hexdigest()


# ------------------------------------------------------------------
# Écriture
# ------------------------------------------------------------------


def store_problem(session: Session, problem: Problem, *, now: datetime | None = None) -> None:
    """Ajoute le problème ou compte une répétition, puis fait le ménage."""

    from opencoach.database.models import ProblemReport

    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    problem = Problem(
        source=problem.source,
        level=problem.level,
        title=(_clean(problem.title.splitlines()[0] if problem.title else "", 290) or "Problème sans message")
        .replace("\n", " "),
        location=(_clean(problem.location, 190) or "").replace("\n", " ") or None,
        detail=_clean(problem.detail, MAX_DETAIL),
    )
    key = fingerprint(problem)
    row = session.scalar(select(ProblemReport).where(ProblemReport.fingerprint == key))
    if row is None:
        session.add(
            ProblemReport(
                fingerprint=key,
                source=problem.source,
                level=problem.level,
                title=problem.title,
                location=problem.location,
                detail=problem.detail,
                version=_version(),
                occurrences=1,
                first_seen_at=now,
                last_seen_at=now,
            )
        )
    else:
        row.occurrences += 1
        row.last_seen_at = now
        row.level = problem.level
        row.title = problem.title
        row.detail = problem.detail or row.detail
        row.version = _version()
        # Revenue après traitement : à signaler de nouveau.
        if row.resolved_at is not None:
            row.notified_at = None
        row.resolved_at = None
    session.flush()
    _prune(session, now)
    session.commit()


def _prune(session: Session, now: datetime) -> None:
    from opencoach.database.models import ProblemReport

    session.execute(delete(ProblemReport).where(ProblemReport.last_seen_at < now - RETENTION))
    total = session.scalar(select(func.count()).select_from(ProblemReport)) or 0
    if total > MAX_ROWS:
        oldest = (
            select(ProblemReport.id)
            .order_by(ProblemReport.last_seen_at)
            .limit(total - MAX_ROWS)
        )
        session.execute(delete(ProblemReport).where(ProblemReport.id.in_(oldest)))


def _version() -> str | None:
    try:
        return (Path(__file__).resolve().parents[3] / "VERSION").read_text("utf-8").strip() or None
    except OSError:
        return None


_queue: queue.Queue[Problem] = queue.Queue(maxsize=MAX_QUEUE)
_worker: threading.Thread | None = None
_worker_lock = threading.Lock()


def record_problem(problem: Problem) -> None:
    """Note un problème sans attendre ni lever d'exception.

    L'écriture se fait dans un autre fil : l'appelant peut être au milieu
    d'une transaction, que SQLite ferait attendre.
    """

    if not ENABLED:
        return
    try:
        _queue.put_nowait(problem)
    except queue.Full:
        return
    _ensure_worker()


def _ensure_worker() -> None:
    global _worker
    with _worker_lock:
        if _worker is None or not _worker.is_alive():
            _worker = threading.Thread(target=_run_worker, name="journal", daemon=True)
            _worker.start()


def _run_worker() -> None:
    from opencoach.database.session import SessionLocal

    while True:
        problem = _queue.get()
        try:
            with SessionLocal() as session:
                store_problem(session, problem)
        except Exception as exc:  # noqa: BLE001
            # Surtout pas « logging » : le journal s'appellerait lui-même.
            print(f"[AVERTISSEMENT] Journal non écrit : {exc}", file=sys.__stderr__)
        finally:
            _queue.task_done()


def flush(timeout: float = FLUSH_TIMEOUT) -> None:
    """Attend la fin des écritures (arrêt du serveur, fin d'une tâche)."""

    if _worker is None:
        return
    waiter = threading.Thread(target=_queue.join, daemon=True)
    waiter.start()
    waiter.join(timeout)


# ------------------------------------------------------------------
# Journaux Python
# ------------------------------------------------------------------


class ProblemLogHandler(logging.Handler):
    """Recopie les avertissements et erreurs d'OpenCoach dans le journal."""

    def emit(self, record: logging.LogRecord) -> None:
        try:
            context = current_context.get() or {}
            message = record.getMessage()
            detail = None
            if record.exc_info and record.exc_info[1] is not None:
                detail = "".join(traceback.format_exception(*record.exc_info))
                message = f"{message.rstrip('. ')} : {describe_exception(record.exc_info[1])}"
            is_error = record.levelno >= logging.ERROR
            if is_error and "logged" in context:
                context["logged"] = True
            record_problem(
                Problem(
                    source=context.get("source", "server"),
                    level="error" if is_error else "warning",
                    title=message,
                    location=context.get("location") or record.name,
                    detail=detail,
                )
            )
        except Exception:  # noqa: BLE001
            pass


def describe_exception(error: BaseException) -> str:
    text = str(error).strip().splitlines()
    return f"{type(error).__name__} — {text[0]}" if text else type(error).__name__


def install_log_handler() -> None:
    """Branche le journal sur tous les journaux ``opencoach.*``."""

    root = logging.getLogger("opencoach")
    if any(isinstance(handler, ProblemLogHandler) for handler in root.handlers):
        return
    root.addHandler(ProblemLogHandler(level=logging.WARNING))
    # Sans autre réglage, Python n'affiche les messages que s'il n'y a
    # aucun gestionnaire : le garder pour « journalctl ».
    root.addHandler(_stderr_handler())
    atexit.register(flush)


def _stderr_handler() -> logging.Handler:
    handler = logging.StreamHandler()
    handler.setLevel(logging.WARNING)
    return handler


# ------------------------------------------------------------------
# Tâches planifiées
# ------------------------------------------------------------------

_TASK_LINE = re.compile(r"^\s*\[?(ERREUR|AVERTISSEMENT|ERROR|WARNING)\b\]?\s*:?\s*(.+)$")


class _TaskOutput:
    """Laisse passer l'affichage et note les lignes d'erreur."""

    def __init__(self, stream, label: str, context: dict) -> None:
        self._stream = stream
        self._label = label
        self._context = context
        self._pending = ""

    def write(self, text: str) -> int:
        written = self._stream.write(text)
        self._pending += text
        *lines, self._pending = self._pending.split("\n")
        for line in lines:
            match = _TASK_LINE.match(line)
            if match is None:
                continue
            is_error = match.group(1) in {"ERREUR", "ERROR"}
            self._context["logged"] = self._context["logged"] or is_error
            record_problem(
                Problem(
                    source="task",
                    level="error" if is_error else "warning",
                    title=match.group(2),
                    location=self._label,
                )
            )
        return written

    def __getattr__(self, name: str):
        return getattr(self._stream, name)


def run_logged_task(label: str, main: Callable[[], int | None]) -> int:
    """Exécute une tâche planifiée en notant ses échecs dans le journal.

    Le code de retour et l'affichage ne changent pas : systemd et
    ``journalctl`` voient la même chose qu'avant.
    """

    install_log_handler()
    context = {"source": "task", "location": label, "logged": False}
    token = current_context.set(context)
    stdout, stderr = sys.stdout, sys.stderr
    sys.stdout = _TaskOutput(stdout, label, context)
    sys.stderr = _TaskOutput(stderr, label, context)
    try:
        try:
            code = int(main() or 0)
        except SystemExit as stop:
            code = stop.code if isinstance(stop.code, int) else int(stop.code is not None)
        if code and not context["logged"]:
            record_problem(
                Problem(
                    source="task",
                    level="error",
                    title=f"La tâche s'est terminée en échec (code {code}).",
                    location=label,
                )
            )
        return code
    except Exception as exc:
        record_problem(
            Problem(
                source="task",
                level="error",
                title=f"La tâche s'est arrêtée : {describe_exception(exc)}",
                location=label,
                detail=traceback.format_exc(),
            )
        )
        raise
    finally:
        sys.stdout, sys.stderr = stdout, stderr
        current_context.reset(token)
        flush()
        _notify_problems()


def _notify_problems() -> None:
    """Prévient les administrateurs ; un échec ne touche pas la tâche."""

    if not ENABLED:
        return
    from opencoach.database.session import SessionLocal
    from opencoach.services.problem_alerts import notify_new_problems

    try:
        with SessionLocal() as session:
            notify_new_problems(session)
    except Exception as exc:  # noqa: BLE001
        print(f"[AVERTISSEMENT] Erreurs du journal non signalées : {exc}", file=sys.__stderr__)
