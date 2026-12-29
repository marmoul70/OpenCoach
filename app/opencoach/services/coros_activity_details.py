"""Import du détail des activités COROS depuis leurs fichiers FIT.

Pour chaque sortie COROS sans détail, OpenCoach demande à COROS MCP
l'adresse du fichier FIT d'origine, le télécharge et en extrait les
flux (FC, allure, cadence, puissance, distance) et les tours.

Seules les sorties récentes (``RECENT_DAYS``) sont concernées :
l'historique ancien n'est pas rattrapé. COROS limite le nombre de
fichiers FIT par jour : chaque passage n'en télécharge qu'un petit
nombre, les plus récents d'abord. Une
sortie dont le fichier reste illisible n'est retentée que
``MAX_ATTEMPTS`` fois (compteur dans ``config["coros_fit_failures"]``).
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timedelta, timezone
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlparse
from uuid import UUID

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import (
    Activity,
    ActivityDetail as ActivityDetailModel,
    CorosDailyData,
    IntegrationConnection,
)
from opencoach.database.repositories import SqlActivityDetailRepository
from opencoach.database.repositories.errors import ActivityRepositoryError
from opencoach.integrations.coros.activity_mapper import SPORT_NAMES
from opencoach.integrations.coros.errors import CorosMcpToolError
from opencoach.integrations.coros.fit_detail import CorosFitError, read_coros_fit

logger = logging.getLogger(__name__)

FAILURES_KEY = "coros_fit_failures"
MAX_ATTEMPTS = 3
MAX_FIT_BYTES = 20 * 1024 * 1024
FIT_URL_TOOL = "queryActivityFitFileDownloadUrls"
# Réponse de COROS quand il n'a plus le fichier d'une sortie (trop ancienne).
NO_FIT_FILE = "did not return a FIT file URL"
RECENT_DAYS = 3

_FIT_URL = re.compile(r"https://[^\s\"'<>]+\.fit\b")
_SPORT_CODES = {name: code for code, name in SPORT_NAMES.items()}

Downloader = Callable[[str], bytes]


@dataclass(slots=True)
class FitImportResult:
    imported: int = 0
    failed: list[str] = field(default_factory=list)
    stopped: bool = False


def import_coros_activity_details(
    db: Session,
    athlete_profile_id: UUID,
    client: Any,
    *,
    max_downloads: int,
    download: Downloader | None = None,
    now: datetime | None = None,
) -> FitImportResult:
    """Importe le détail des sorties COROS qui n'en ont pas encore."""

    result = FitImportResult()
    if max_downloads <= 0:
        return result

    connection = db.scalar(select(IntegrationConnection).where(
        IntegrationConnection.athlete_profile_id == athlete_profile_id,
        IntegrationConnection.provider == "coros",
    ))
    failures: dict[str, int] = dict(
        ((connection.config or {}).get(FAILURES_KEY) or {})
        if connection is not None
        else {}
    )

    since = (now or datetime.now(timezone.utc)).replace(tzinfo=None) - timedelta(
        days=RECENT_DAYS
    )
    candidates = _activities_without_detail(db, athlete_profile_id, failures, since)
    if not candidates:
        return result

    sport_codes = _sport_codes_from_snapshots(db, athlete_profile_id)
    repository = SqlActivityDetailRepository(db)
    fetch = download or download_fit

    for activity in candidates:
        if result.imported + len(result.failed) >= max_downloads:
            break
        label_id = activity.provider_activity_id
        sport_code = sport_codes.get(label_id) or _SPORT_CODES.get(activity.sport_type)
        if sport_code is None:
            continue
        try:
            url = _fit_url(client, label_id, sport_code)
            detail, device = read_coros_fit(fetch(url), label_id)
            if device and not activity.device_name:
                activity.device_name = device[:120]
            repository.save_activity_detail(athlete_profile_id, detail)
        except CorosMcpToolError as exc:
            db.rollback()
            if _still_recent(activity, now):
                # Sortie en cours ou qui vient de finir : COROS n'a pas encore le fichier.
                # Rien d'anormal, la synchro suivante le reprendra.
                logger.info("Fichier FIT COROS de %s pas encore prêt : %s", label_id, exc)
                continue
            # Quota journalier atteint ou refus : on reprendra plus tard.
            logger.warning("COROS refuse le fichier FIT de %s : %s", label_id, exc)
            result.stopped = True
            break
        except (
            CorosFitError,
            ActivityRepositoryError,
            httpx.HTTPError,
            ValueError,
        ) as exc:
            db.rollback()
            logger.warning("Détail FIT COROS %s impossible : %s", label_id, exc)
            failures[label_id] = failures.get(label_id, 0) + 1
            result.failed.append(label_id)
            continue
        failures.pop(label_id, None)
        result.imported += 1

    if connection is not None:
        connection.config = {**(connection.config or {}), FAILURES_KEY: failures}
        db.commit()
    return result


# Une sortie qui a commencé il y a moins de 4 h peut être encore en cours :
# COROS n'en a pas encore le fichier, et le résumé reçu peut être partiel.
NOT_READY_HOURS = 4


def _still_recent(activity: Activity, now: datetime | None) -> bool:
    start = activity.start_at
    if start is None:
        return False
    if start.tzinfo is not None:
        start = start.astimezone(timezone.utc).replace(tzinfo=None)
    current = now or datetime.now(timezone.utc)
    if current.tzinfo is not None:
        current = current.astimezone(timezone.utc).replace(tzinfo=None)
    return current - start < timedelta(hours=NOT_READY_HOURS)


def import_single_activity_detail(
    db: Session,
    athlete_profile_id: UUID,
    activity: Activity,
    client: Any,
    *,
    download: Downloader | None = None,
) -> str:
    """Importe à la demande le détail d'une sortie COROS, quelle que soit sa date.

    Retourne ``imported``, ``already`` (détail déjà présent),
    ``unsupported`` (sport inconnu), ``unavailable`` (COROS n'a plus le
    fichier : sortie de plus de trois mois environ), ``quota`` (COROS refuse,
    souvent le quota journalier) ou ``failed`` (fichier illisible).
    """

    if activity.provider != "coros" or activity.athlete_profile_id != athlete_profile_id:
        return "unsupported"
    repository = SqlActivityDetailRepository(db)
    if repository.get_activity_detail(athlete_profile_id, activity.id) is not None:
        return "already"
    label_id = activity.provider_activity_id
    sport_code = (
        _sport_codes_from_snapshots(db, athlete_profile_id).get(label_id)
        or _SPORT_CODES.get(activity.sport_type)
    )
    if sport_code is None:
        return "unsupported"
    try:
        url = _fit_url(client, label_id, sport_code)
        detail, device = read_coros_fit((download or download_fit)(url), label_id)
        if device and not activity.device_name:
            activity.device_name = device[:120]
        repository.save_activity_detail(athlete_profile_id, detail)
    except CorosMcpToolError as exc:
        if NO_FIT_FILE in str(exc):
            # COROS ne garde le fichier que pour les sorties des trois derniers mois environ.
            return "unavailable"
        logger.warning("COROS refuse le fichier FIT de %s.", label_id)
        return "quota"
    except (CorosFitError, ActivityRepositoryError, httpx.HTTPError, ValueError) as exc:
        db.rollback()
        logger.warning("Détail FIT COROS %s impossible : %s", label_id, exc)
        return "failed"
    db.commit()
    return "imported"


def coros_access_token(db: Session, athlete_profile_id: UUID) -> str | None:
    """Jeton COROS valide (renouvelé et conservé si besoin), ou None."""

    import json
    import os

    from opencoach.integrations.coros.oauth import CorosOAuthClientService
    from opencoach.integrations.coros.tokens import refresh_secret_if_needed
    from opencoach.security import SecretCipher

    connection = db.scalar(select(IntegrationConnection).where(
        IntegrationConnection.athlete_profile_id == athlete_profile_id,
        IntegrationConnection.provider == "coros",
    ))
    if connection is None or not connection.enabled or connection.encrypted_secret is None:
        return None
    cipher = SecretCipher.from_env()
    secret = json.loads(cipher.decrypt(connection.encrypted_secret))
    if secret.get("status") != "connected":
        return None
    oauth = CorosOAuthClientService(
        redirect_uri=os.getenv("OPENCOACH_COROS_REDIRECT_URI", "http://127.0.0.1:43123/callback")
    )
    refreshed = refresh_secret_if_needed(
        secret, oauth, now=datetime.now(timezone.utc).timestamp()
    )
    # Un jeton renouvelé doit être conservé, sinon le suivant échoue.
    if refreshed != secret:
        connection.encrypted_secret = cipher.encrypt(
            json.dumps(refreshed, separators=(",", ":"))
        )
        db.commit()
    return refreshed.get("access_token")


def _activities_without_detail(
    db: Session,
    athlete_profile_id: UUID,
    failures: dict[str, int],
    since: datetime,
) -> list[Activity]:
    activities = db.scalars(
        select(Activity)
        .outerjoin(
            ActivityDetailModel,
            ActivityDetailModel.activity_id == Activity.id,
        )
        .where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.provider == "coros",
            ActivityDetailModel.activity_id.is_(None),
            Activity.start_at >= since,
        )
        .order_by(Activity.start_at.desc())
    ).all()
    return [
        activity
        for activity in activities
        if failures.get(activity.provider_activity_id, 0) < MAX_ATTEMPTS
    ]


def _sport_codes_from_snapshots(
    db: Session,
    athlete_profile_id: UUID,
) -> dict[str, int]:
    """Code sport COROS de chaque sortie, lu dans les relevés bruts."""

    codes: dict[str, int] = {}
    snapshots = db.scalars(select(CorosDailyData.payload).where(
        CorosDailyData.athlete_profile_id == athlete_profile_id,
        CorosDailyData.category == "activities",
    )).all()
    for payload in snapshots:
        if not isinstance(payload, dict):
            continue
        records = payload.get("activities")
        if not isinstance(records, list):
            records = [payload]
        for record in records:
            if not isinstance(record, dict):
                continue
            label_id = record.get("labelId") or record.get("label_id")
            sport = record.get("sportType") or record.get("sport_type")
            if label_id is not None and isinstance(sport, int) and not isinstance(sport, bool):
                codes[str(label_id)] = sport
    return codes


def _fit_url(client: Any, label_id: str, sport_code: int) -> str:
    response = client.call_tool(
        FIT_URL_TOOL,
        {"labelId": label_id, "sportType": sport_code},
    )
    for url in _FIT_URL.findall(_collect_text(response)):
        if _trusted_host(url):
            return url
    raise ValueError("Aucune adresse de fichier FIT COROS.")


def _collect_text(value: object) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        return "\n".join(_collect_text(item) for item in value.values())
    if isinstance(value, list):
        return "\n".join(_collect_text(item) for item in value)
    return ""


def _trusted_host(url: str) -> bool:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    return parsed.scheme == "https" and (
        host == "coros.com" or host.endswith(".coros.com")
    )


def download_fit(url: str) -> bytes:
    """Télécharge un fichier FIT COROS (taille bornée)."""

    if not _trusted_host(url):
        raise ValueError("Adresse de fichier FIT non COROS.")
    with httpx.stream("GET", url, timeout=30.0, follow_redirects=False) as response:
        response.raise_for_status()
        chunks: list[bytes] = []
        size = 0
        for chunk in response.iter_bytes():
            size += len(chunk)
            if size > MAX_FIT_BYTES:
                raise ValueError("Fichier FIT COROS trop volumineux.")
            chunks.append(chunk)
    return b"".join(chunks)


def import_details_safely(
    db: Session,
    athlete_profile_id: UUID,
    access_token: str,
    *,
    max_downloads: int,
    log: logging.Logger | None = None,
) -> None:
    """Variante tolérante appelée en fin de synchro : n'échoue jamais."""

    from opencoach.integrations.coros.client import CorosMcpClient

    try:
        result = import_coros_activity_details(
            db,
            athlete_profile_id,
            CorosMcpClient(access_token),
            max_downloads=max_downloads,
        )
        if result.imported or result.failed:
            (log or logger).info(
                "Détails FIT COROS : %s importé(s), %s en échec.",
                result.imported,
                len(result.failed),
            )
    except Exception:  # noqa: BLE001
        db.rollback()
        (log or logger).exception("Import des détails FIT COROS impossible.")
