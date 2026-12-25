"""Surveillance depuis l'extérieur de la VM (« dead man's switch »).

OpenCoach envoie une pulsation à un service externe (healthchecks.io, Uptime Kuma,
Better Stack…) : toutes les 15 min si le serveur répond, et après chaque sauvegarde
réussie et vérifiée. Quand les pulsations s'arrêtent — VM éteinte, disque plein,
serveur planté, tâches arrêtées, sauvegarde ratée —, c'est le service externe qui
prévient l'administrateur. Rien n'est envoyé d'autre que la requête elle-même.
"""

from __future__ import annotations

import logging
import os
import urllib.error
import urllib.request
from collections.abc import Callable
from datetime import datetime, timezone
from urllib.parse import urlsplit

from sqlalchemy.orm import Session

from opencoach.database.models import MonitoringSettings
from opencoach.database.models.monitoring_settings import MONITORING_SETTINGS_ID
from opencoach.security import SecretCipher

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 10
KINDS = ("heartbeat", "backup")


class MonitoringError(ValueError):
    """Adresse refusée (message pour l'écran)."""


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def clean_url(value: str) -> str:
    url = (value or "").strip()
    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"} or not parts.hostname or len(url) > 500:
        raise MonitoringError("Colle l'adresse complète donnée par le service, en https://…")
    if parts.username or parts.password:
        raise MonitoringError("L'adresse ne doit pas contenir d'identifiant ni de mot de passe.")
    return url


def masked(url: str | None) -> str | None:
    """« https://hc-ping.com/…9f3a » : assez pour reconnaître l'adresse, pas pour la réutiliser."""

    if not url:
        return None
    parts = urlsplit(url)
    tail = url.rstrip("/")[-4:]
    return f"{parts.scheme}://{parts.hostname}/…{tail}"


def stored(db: Session) -> MonitoringSettings | None:
    return db.get(MonitoringSettings, MONITORING_SETTINGS_ID)


def _decrypt(value: bytes | None) -> str | None:
    if not value:
        return None
    try:
        return SecretCipher.from_env().decrypt(value)
    except Exception:  # noqa: BLE001 - clé changée : l'adresse est à recoller
        return None


def urls(db: Session) -> dict[str, str | None]:
    row = stored(db)
    if row is None:
        return {"heartbeat": None, "backup": None}
    return {"heartbeat": _decrypt(row.encrypted_heartbeat_url), "backup": _decrypt(row.encrypted_backup_url)}


def save_urls(db: Session, *, heartbeat_url: str | None, backup_url: str | None) -> MonitoringSettings:
    """``None`` : adresse inchangée ; chaîne vide : adresse retirée."""

    row = stored(db) or MonitoringSettings(id=MONITORING_SETTINGS_ID)
    cipher = SecretCipher.from_env()
    for value, attribute, status in (
        (heartbeat_url, "encrypted_heartbeat_url", ("heartbeat_at", "heartbeat_error")),
        (backup_url, "encrypted_backup_url", ("backup_ping_at", "backup_error")),
    ):
        if value is None:
            continue
        if value.strip() == "":
            setattr(row, attribute, None)
        else:
            setattr(row, attribute, cipher.encrypt(clean_url(value)))
        # Nouvelle adresse : l'état d'avant ne la concerne pas.
        setattr(row, status[0], None)
        setattr(row, status[1], None)
    db.add(row)
    db.commit()
    return row


def ping(url: str) -> str | None:
    """Envoie la pulsation ; rend le message d'erreur, ou None si elle est passée."""

    request = urllib.request.Request(url, headers={"User-Agent": "OpenCoach-monitoring"})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310 - adresse réglée par l'admin
            if response.status >= 400:
                return f"Le service a répondu {response.status}."
    except urllib.error.HTTPError as error:
        return f"Le service a répondu {error.code} : vérifie l'adresse."
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        reason = getattr(error, "reason", error)
        return f"Service injoignable ({str(reason)[:120]})."
    return None


def backend_answers(base_url: str | None = None) -> bool:
    """Le serveur web répond-il et lit-il sa base ? (sinon pas de pulsation : le service externe prévient)."""

    url = (base_url or os.environ.get("OPENCOACH_BACKEND_URL") or "http://127.0.0.1:8000").rstrip("/")
    try:
        with urllib.request.urlopen(f"{url}/api/health/ready", timeout=TIMEOUT_SECONDS) as response:  # noqa: S310
            return response.status == 200
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def send_heartbeat(
    db: Session,
    *,
    sender: Callable[[str], str | None] | None = None,
    backend_check: Callable[[], bool] | None = None,
) -> bool:
    """Pulsation du serveur. Rend True si elle est partie."""

    sender = sender or ping
    backend_check = backend_check or backend_answers

    row = stored(db)
    url = _decrypt(row.encrypted_heartbeat_url) if row else None
    if row is None or not url:
        return False
    if not backend_check():
        row.heartbeat_error = "Le serveur web ne répond pas : pulsation retenue, le service externe va prévenir."
        db.commit()
        return False
    error = sender(url)
    if error is None:
        row.heartbeat_at, row.heartbeat_error = _now(), None
    else:
        row.heartbeat_error = error
    db.commit()
    return error is None


def send_heartbeat_safely(db: Session) -> None:
    try:
        send_heartbeat(db)
    except Exception:  # noqa: BLE001 - la surveillance ne bloque jamais la tâche
        db.rollback()
        logger.warning("Pulsation de surveillance impossible.", exc_info=True)


def ping_backup(db: Session, *, sender: Callable[[str], str | None] | None = None) -> bool:
    """Après une sauvegarde réussie et vérifiée."""

    sender = sender or ping

    row = stored(db)
    url = _decrypt(row.encrypted_backup_url) if row else None
    if row is None or not url:
        return False
    error = sender(url)
    if error is None:
        row.backup_ping_at, row.backup_error = _now(), None
    else:
        row.backup_error = error
    db.commit()
    return error is None


def test_ping(db: Session, kind: str, *, sender: Callable[[str], str | None] | None = None) -> str | None:
    """Envoie une pulsation tout de suite ; rend l'erreur ou None."""

    if kind not in KINDS:
        raise MonitoringError("Pulsation inconnue.")
    url = urls(db)[kind]
    if not url:
        raise MonitoringError("Colle d'abord l'adresse puis enregistre.")
    if kind == "heartbeat":
        ok = send_heartbeat(db, sender=sender)
        row = stored(db)
        return None if ok else (row.heartbeat_error if row else "Pulsation impossible.")
    ok = ping_backup(db, sender=sender)
    row = stored(db)
    return None if ok else (row.backup_error if row else "Pulsation impossible.")
