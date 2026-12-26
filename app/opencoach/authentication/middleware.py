"""Middleware de protection HTTP OpenCoach."""

from __future__ import annotations

from starlette.middleware.base import (
    BaseHTTPMiddleware,
)
from starlette.requests import Request
from starlette.responses import (
    JSONResponse,
)

from uuid import UUID

from sqlalchemy import select

from opencoach.authentication.auth import (
    COOKIE_NAME,
    SessionIdentity,
    read_session_identity,
)


PUBLIC_PATHS = {
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/session",
    "/api/auth/setup-status",
    "/api/backups/restore",
    "/api/auth/logout",
    "/api/health",
    "/api/health/ready",
    "/api/legal",
}

# Chemins publics par préfixe (jeton secret dans l'adresse).
PUBLIC_PREFIXES = (
    "/api/calendar/feed/",
    # Parcours partagés : la page, sa carte et son GPX (jeton secret dans l'adresse).
    "/api/share/routes/",
    # Demande d'invitation (page de connexion) et lien d'invitation (jeton secret).
    "/api/invitations/",
)

PROTECTED_EXACT_PATHS = {
    "/docs",
    "/redoc",
    "/openapi.json",
}


def read_active_session_identity(
    token: str | None,
) -> SessionIdentity | None:
    """Valide le cookie puis vérifie que la session n'est pas révoquée.

    La session est refusée si le compte n'existe plus, est désactivé,
    ou si sa version de session a changé depuis l'émission du cookie
    (déconnexion de tous les appareils, changement de PIN).
    """

    identity = read_session_identity(token)

    if identity is None or identity.user_id is None:
        return None

    try:
        user_id = UUID(identity.user_id)
    except ValueError:
        return None

    # Import local : le middleware est chargé avant la configuration
    # de la base dans certains contextes (tests, scripts).
    from opencoach.database.models.user import User
    from opencoach.database.session import SessionLocal

    db = SessionLocal()
    try:
        row = db.execute(
            select(
                User.active,
                User.session_version,
                User.last_seen_on,
            ).where(User.id == user_id)
        ).first()

        if row is None:
            return None

        active, session_version, last_seen_on = row

        if not active or session_version != identity.session_version:
            return None

        _note_visit(db, user_id, last_seen_on)
    finally:
        db.close()

    return identity


def _note_visit(db, user_id: UUID, last_seen_on) -> None:
    """Jour de la dernière visite (heure de Paris), écrit une fois par jour au plus."""

    from datetime import datetime
    from zoneinfo import ZoneInfo

    from sqlalchemy import update

    from opencoach.database.models.user import User

    today = datetime.now(ZoneInfo("Europe/Paris")).date()
    if last_seen_on == today:
        return
    try:
        db.execute(update(User).where(User.id == user_id).values(last_seen_on=today))
        db.commit()
    except Exception:  # noqa: BLE001 - une visite non notée ne bloque jamais la requête
        db.rollback()


class AuthenticationMiddleware(
    BaseHTTPMiddleware
):
    async def dispatch(
        self,
        request: Request,
        call_next,
    ):
        path = (
            request.url.path
        )

        requires_auth = (
            (
                path.startswith(
                    "/api/"
                )
                and path
                not in PUBLIC_PATHS
                # Flux d'agenda : le jeton secret de l'adresse fait foi.
                and not path.startswith(
                    PUBLIC_PREFIXES
                )
            )
            or path
            in PROTECTED_EXACT_PATHS
        )

        token = request.cookies.get(COOKIE_NAME)
        identity = read_active_session_identity(token)
        authenticated_user_id = (
            identity.user_id
            if identity is not None
            else None
        )

        if authenticated_user_id is not None:
            request.state.user_id = authenticated_user_id

        if requires_auth and authenticated_user_id is None:
            return JSONResponse(
                status_code=401,
                content={
                    "detail": "Authentification requise."
                },
            )

        return await call_next(request)
