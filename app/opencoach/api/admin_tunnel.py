"""Accès internet (tunnel Cloudflare), réglé par l'administrateur.

Le jeton n'est jamais renvoyé : la réponse dit seulement s'il est enregistré
et à quel tunnel il correspond.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from opencoach.authentication.dependencies import require_admin
from opencoach.services import tunnel

router = APIRouter(prefix="/api/admin/tunnel", tags=["admin"], dependencies=[Depends(require_admin)])


class TokenPayload(BaseModel):
    token: str = Field(min_length=1, max_length=4000)


def _run(action, *args) -> dict:
    try:
        return action(*args)
    except tunnel.TunnelError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("")
def get_tunnel() -> dict:
    return _run(tunnel.status)


@router.put("/token")
def put_tunnel_token(payload: TokenPayload) -> dict:
    """Essaie le jeton (30 s au plus) puis le garde s'il se connecte."""

    return _run(tunnel.save_token, payload.token)


@router.post("/restart")
def restart_tunnel() -> dict:
    return _run(tunnel.restart)


@router.post("/stop")
def stop_tunnel() -> dict:
    return _run(tunnel.stop)
