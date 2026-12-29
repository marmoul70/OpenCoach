"""Tâches de fond : ce qui ferait attendre l'écran (e-mails, notifications, exports, copies).

Deux formes :
- ``run_later`` : lancer et oublier (e-mail de bienvenue, notification envoyée
  pendant une requête). Un échec est écrit dans le journal, jamais montré.
- ``start`` : une tâche que l'écran suit (``GET /api/jobs/{id}``) : export des
  données, sauvegarde, copie vers le NAS, e-mail du bilan. Elle peut laisser un
  fichier à télécharger (``GET /api/jobs/{id}/file``).

Tout reste en mémoire (un seul processus uvicorn) ; une tâche finie est oubliée
au bout d'une heure, son fichier effacé. En test, ``INLINE = True`` exécute tout
tout de suite (``conftest.py``).

Une tâche ouvre sa propre session : ``session_factory(db)`` la crée sur le même
moteur que la requête qui l'a lancée.
"""

from __future__ import annotations

import logging
import threading
import time
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

logger = logging.getLogger("opencoach.background")

INLINE = False
KEEP_SECONDS = 3600
GENERIC_ERROR = "La tâche n'a pas abouti. Réessaie dans un moment."

_pool = ThreadPoolExecutor(max_workers=3, thread_name_prefix="fond")
_lock = threading.Lock()


class JobError(Exception):
    """Échec expliqué : son message est montré tel quel à l'athlète."""


@dataclass
class Job:
    id: str
    kind: str
    owner: UUID
    status: str = "running"  # running, done, error
    message: str | None = None
    result: dict[str, Any] = field(default_factory=dict)
    file: Path | None = None
    filename: str | None = None
    media_type: str = "application/octet-stream"
    finished_at: float | None = None


_jobs: dict[str, Job] = {}


def session_factory(db: Session) -> sessionmaker:
    """Sessions sur le même moteur que ``db`` (celui de la requête)."""

    return sessionmaker(bind=db.get_bind(), autoflush=False, expire_on_commit=False)


def _submit(fn: Callable[[], None]) -> None:
    if INLINE:
        fn()
    else:
        _pool.submit(fn)


def run_later(fn: Callable[..., Any], *args: Any, **kwargs: Any) -> None:
    """Lance ``fn`` hors de la requête ; un échec part dans le journal."""

    def _run() -> None:
        try:
            fn(*args, **kwargs)
        except Exception:  # noqa: BLE001 - rien ne doit remonter jusqu'au fil
            logger.warning("Tâche de fond en échec : %s", getattr(fn, "__name__", "?"), exc_info=True)

    _submit(_run)


def start(kind: str, owner: UUID, work: Callable[[Job], dict[str, Any] | None]) -> Job:
    """Lance une tâche suivie ; la même tâche déjà en cours pour ce compte est rendue."""

    _purge()
    with _lock:
        for job in _jobs.values():
            if job.kind == kind and job.owner == owner and job.status == "running":
                return job
        job = Job(id=uuid.uuid4().hex, kind=kind, owner=owner)
        _jobs[job.id] = job

    def _run() -> None:
        try:
            job.result = work(job) or {}
            job.status = "done"
        except JobError as exc:
            job.message = str(exc)
            job.status = "error"
        except Exception:  # noqa: BLE001 - message simple à l'écran, détail dans le journal
            logger.warning("Tâche « %s » en échec.", kind, exc_info=True)
            job.message = GENERIC_ERROR
            job.status = "error"
        finally:
            job.finished_at = time.monotonic()

    _submit(_run)
    return job


def get(job_id: str, owner: UUID) -> Job | None:
    """La tâche, seulement pour le compte qui l'a lancée."""

    job = _jobs.get(job_id)
    if job is None or job.owner != owner:
        return None
    return job


def _purge() -> None:
    now = time.monotonic()
    with _lock:
        old = [key for key, job in _jobs.items() if job.finished_at is not None and now - job.finished_at > KEEP_SECONDS]
        for key in old:
            job = _jobs.pop(key)
            if job.file is not None:
                job.file.unlink(missing_ok=True)


def clear() -> None:
    """Oublie toutes les tâches (tests)."""

    with _lock:
        for job in _jobs.values():
            if job.file is not None:
                job.file.unlink(missing_ok=True)
        _jobs.clear()


def notify_later(db: Session, *, user_id: UUID, **message: Any) -> None:
    """Notification envoyée hors de la requête (appareils, e-mail de secours).

    ``message`` : arguments de ``PushNotificationService.send_training_reminder``.
    """

    factory = session_factory(db)

    def _send() -> None:
        from opencoach.services.push_notification import PushNotificationService

        with factory() as session:
            PushNotificationService(session).send_training_reminder(user_id=user_id, **message)
            session.commit()

    run_later(_send)
