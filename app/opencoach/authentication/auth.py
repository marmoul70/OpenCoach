"""Authentification locale OpenCoach par utilisateur."""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time

from dataclasses import dataclass
from opencoach.environment import home_root


COOKIE_NAME = "opencoach_session"

# Dossier des données (``OPENCOACH_HOME``), où se trouve le ``.env``.
PROJECT_ROOT = home_root()

ENV_PATH = (
    PROJECT_ROOT
    / ".env"
)


def _load_local_env() -> dict[str, str]:
    values: dict[str, str] = {}

    if not ENV_PATH.exists():
        return values

    for raw_line in ENV_PATH.read_text(
        encoding="utf-8",
    ).splitlines():
        line = raw_line.strip()

        if (
            not line
            or line.startswith("#")
            or "=" not in line
        ):
            continue

        key, value = line.split(
            "=",
            1,
        )

        values[
            key.strip()
        ] = value.strip()

    return values


def _setting(
    name: str,
) -> str | None:
    environment_value = (
        os.environ.get(
            name
        )
    )

    if environment_value:
        return environment_value

    return (
        _load_local_env()
        .get(name)
    )


@dataclass(
    frozen=True,
    slots=True,
)
class SessionIdentity:
    user_id: str | None
    expires_at: int
    session_version: int = 0


@dataclass(
    frozen=True,
    slots=True,
)
class AuthSettings:
    session_secret: bytes
    session_days: int
    max_attempts: int
    lock_seconds: int


def get_auth_settings() -> AuthSettings:
    secret_raw = _setting(
        "OPENCOACH_AUTH_SESSION_SECRET"
    )

    if not secret_raw:
        raise RuntimeError(
            "Secret de session OpenCoach non configuré."
        )

    return AuthSettings(
        session_secret=secret_raw.encode("utf-8"),
        session_days=int(
            _setting("OPENCOACH_AUTH_SESSION_DAYS") or "30"
        ),
        max_attempts=int(
            _setting("OPENCOACH_AUTH_MAX_ATTEMPTS") or "5"
        ),
        lock_seconds=int(
            _setting("OPENCOACH_AUTH_LOCK_SECONDS") or "300"
        ),
    )


def create_session_token(
    user_id: str,
    session_version: int = 0,
) -> tuple[
    str,
    int,
]:
    """Crée un token de session signé.

    ``user_id`` reste optionnel pendant la migration
    depuis l'ancienne authentification locale.
    """

    settings = (
        get_auth_settings()
    )

    max_age = (
        settings.session_days
        * 24
        * 60
        * 60
    )

    expires_at = (
        int(
            time.time()
        )
        + max_age
    )

    nonce = secrets.token_urlsafe(
        24
    )

    if not user_id:
        raise ValueError(
            "user_id est requis pour créer une session."
        )

    payload = (
        f"{expires_at}."
        f"{user_id}."
        f"{int(session_version)}."
        f"{nonce}"
    )

    signature = hmac.new(
        settings.session_secret,
        payload.encode(
            "utf-8"
        ),
        hashlib.sha256,
    ).hexdigest()

    return (
        f"{payload}.{signature}",
        max_age,
    )


def read_session_identity(
    token: str | None,
) -> SessionIdentity | None:
    """Valide et décode une session utilisateur Auth V2."""

    if not token:
        return None

    settings = (
        get_auth_settings()
    )

    parts = token.split(
        "."
    )

    # Format actuel : expiration.utilisateur.version.nonce.signature
    # Ancien format (sans version) : expiration.utilisateur.nonce.signature,
    # accepté comme version 0 tant que le compte n'a révoqué aucune session.
    if len(parts) == 5:
        (
            expires_raw,
            user_id,
            version_raw,
            nonce,
            signature,
        ) = parts
    elif len(parts) == 4:
        (
            expires_raw,
            user_id,
            nonce,
            signature,
        ) = parts
        version_raw = None
    else:
        return None

    try:
        expires_at = int(
            expires_raw
        )
        session_version = (
            int(version_raw)
            if version_raw is not None
            else 0
        )

    except (
        TypeError,
        ValueError,
    ):
        return None

    if (
        not user_id
        or user_id == "-"
    ):
        return None

    if (
        expires_at
        <= int(
            time.time()
        )
    ):
        return None

    payload = (
        f"{expires_at}."
        f"{user_id}."
        + (
            f"{version_raw}."
            if version_raw is not None
            else ""
        )
        + f"{nonce}"
    )

    expected = hmac.new(
        settings.session_secret,
        payload.encode(
            "utf-8"
        ),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(
        signature,
        expected,
    ):
        return None

    return SessionIdentity(
        user_id=user_id,
        expires_at=expires_at,
        session_version=session_version,
    )


def verify_session_token(
    token: str | None,
) -> bool:
    return (
        read_session_identity(
            token
        )
        is not None
    )
