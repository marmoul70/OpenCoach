"""Applique les limites de débit par compte (``services/rate_limits.py``).

Placé après l'authentification : il lit le compte posé dans ``request.state``.
Les routes publiques (sans compte) ont leurs propres garde-fous (connexion,
demande d'invitation). Middleware ASGI simple : les réponses en flux (CoachIA)
passent sans être retenues.
"""

from __future__ import annotations

import json

from opencoach.services.rate_limits import limiter


class RateLimitMiddleware:
    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        account = (scope.get("state") or {}).get("user_id")
        if account:
            refusal = limiter.check(str(account), scope["method"], scope["path"])
            if refusal is not None:
                body = json.dumps({"detail": refusal.message}, ensure_ascii=False).encode()
                await send({
                    "type": "http.response.start",
                    "status": 429,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"retry-after", str(refusal.retry_after).encode()),
                    ],
                })
                await send({"type": "http.response.body", "body": body})
                return
        await self.app(scope, receive, send)
