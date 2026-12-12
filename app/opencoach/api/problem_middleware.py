"""Note dans le journal les requêtes qui échouent.

- exception non prévue : erreur, avec sa trace ;
- réponse 5xx : erreur ;
- réponse 4xx qui refuse une action de l'athlète : « refus ».

Les refus normaux sont ignorés : session expirée (401), accès réservé
(403) et lecture d'un élément absent (404 en GET, par exemple une course
sans parcours GPX). Le corps envoyé par l'athlète n'est jamais lu.
"""

from __future__ import annotations

import json
import re
import traceback

from fastapi.exception_handlers import http_exception_handler
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.requests import Request

from opencoach.services.problem_log import (
    Problem,
    current_context,
    describe_exception,
    record_problem,
)

IGNORED_STATUSES = {401, 403}
MAX_BODY = 4096
_IDENTIFIER = re.compile(r"/(?:[0-9a-fA-F-]{32,36}|\d+)(?=/|$)")
CALENDAR_FEED = "/api/calendar/feed/"


def is_reportable(method: str, status: int) -> bool:
    if status >= 500:
        return True
    if status < 400 or status in IGNORED_STATUSES:
        return False
    return status != 404 or method not in {"GET", "HEAD"}


def request_location(method: str, path: str) -> str:
    """« GET /api/races/{id}/course » : sans identifiant ni jeton."""

    if path.startswith(CALENDAR_FEED):
        path = f"{CALENDAR_FEED}{{jeton}}"
    return f"{method} {_IDENTIFIER.sub('/{id}', path)}"


def response_message(body: bytes) -> str | None:
    """Message de la réponse ; les valeurs saisies ne sont pas reprises."""

    try:
        detail = json.loads(body).get("detail")
    except (ValueError, AttributeError):
        return None
    if isinstance(detail, str):
        return detail
    if isinstance(detail, dict):
        message = detail.get("message")
        return message if isinstance(message, str) else None
    if isinstance(detail, list):
        parts = [
            f"{'.'.join(str(step) for step in item.get('loc', ()))} : {item.get('msg', '')}"
            for item in detail
            if isinstance(item, dict)
        ]
        return "Champs refusés — " + " ; ".join(parts) if parts else None
    return None


class ProblemLogMiddleware:
    """Intergiciel ASGI placé devant tous les autres."""

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            await self.app(scope, receive, send)
            return

        method = scope["method"]
        location = request_location(method, scope["path"])
        context = {"source": "server", "location": location, "logged": False}
        scope.setdefault("state", {})
        status = 0
        body = b""
        reported = False

        async def watched_send(message) -> None:
            nonlocal status, body, reported
            if message["type"] == "http.response.start":
                status = message["status"]
            elif message["type"] == "http.response.body" and is_reportable(method, status):
                if len(body) < MAX_BODY:
                    body += message.get("body", b"")[:MAX_BODY]
                if not message.get("more_body", False) and not reported:
                    reported = True
                    self._report_response(scope, status, body, location, context)
            await send(message)

        token = current_context.set(context)
        try:
            await self.app(scope, receive, watched_send)
        except Exception as exc:
            record_problem(
                Problem(
                    source="server",
                    level="error",
                    title=f"Erreur inattendue : {describe_exception(exc)}",
                    location=location,
                    detail=traceback.format_exc(),
                )
            )
            raise
        finally:
            current_context.reset(token)

    @staticmethod
    def _report_response(scope, status: int, body: bytes, location: str, context: dict) -> None:
        # Échec déjà noté, avec sa trace, par un message de journal.
        if status >= 500 and context["logged"]:
            return
        record_problem(
            Problem(
                source="server",
                level="error" if status >= 500 else "refused",
                title=f"{response_message(body) or 'Réponse en échec'} ({status})",
                location=location,
                detail=scope["state"].get("problem_cause"),
            )
        )


async def http_exception_with_cause(request: Request, exc: StarletteHTTPException):
    """Garde la cause d'un « raise HTTPException(502) from erreur »."""

    if exc.status_code >= 500 and exc.__cause__ is not None:
        request.state.problem_cause = "".join(traceback.format_exception(exc.__cause__))
    return await http_exception_handler(request, exc)
