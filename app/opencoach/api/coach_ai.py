"""CoachIA : réglages du compte IA, conversations et réponses au fil de l'eau.

Toutes les routes sauf ``/status`` répondent 404 tant que l'instance n'est
pas installée avec ``--ia`` : sans IA, OpenCoach reste tel qu'avant.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
from opencoach.database.session import get_db
from opencoach.integrations.coach_ai import subscription_login
from opencoach.integrations.coach_ai.base import CoachAIError
from opencoach.services.coach_ai import chat
from opencoach.services.coach_ai import settings as coach_settings

router = APIRouter(prefix="/api/coach-ai", tags=["coach-ai"])


def require_installed() -> None:
    if not coach_settings.coach_ai_installed():
        raise HTTPException(status_code=404, detail="CoachIA n'est pas installé sur ce serveur.")


class StatusResponse(BaseModel):
    installed: bool
    configured: bool
    provider: str | None = None
    model: str | None = None
    actions_enabled: bool = False
    # Ce que le serveur sait faire : Claude Code présent, bibliothèque Anthropic présente.
    subscription_available: bool = False
    api_key_available: bool = False


class SettingsPayload(BaseModel):
    provider: Literal["subscription", "api_key"]
    model: Literal["opus", "sonnet", "haiku"] = coach_settings.DEFAULT_MODEL  # type: ignore[assignment]
    actions_enabled: bool = True
    # Vide : inchangé (même mode seulement). Jamais renvoyé.
    secret: str | None = Field(default=None, max_length=500)


class PagePayload(BaseModel):
    kind: Literal["session", "activity", "race", "page"]
    id: str | None = Field(default=None, max_length=64)
    # Sortie : fournisseur de l'adresse /activities/<fournisseur>/<identifiant>.
    provider: str | None = Field(default=None, max_length=20)
    path: str | None = Field(default=None, max_length=200)


class ChatPayload(BaseModel):
    message: str = Field(max_length=chat.MAX_MESSAGE_CHARS)
    conversation_id: UUID | None = None
    page: PagePayload | None = None


class ConversationSummary(BaseModel):
    id: UUID
    title: str
    updated_at: datetime


class MessageResponse(BaseModel):
    id: UUID
    role: str
    content: str
    created_at: datetime
    error: bool = False


class ConversationResponse(ConversationSummary):
    messages: list[MessageResponse]


@router.get("/status", response_model=StatusResponse)
def get_status(
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> StatusResponse:
    if not coach_settings.coach_ai_installed():
        return StatusResponse(installed=False, configured=False)
    stored = coach_settings.stored_settings(db, user_id)
    return StatusResponse(
        installed=True,
        configured=stored is not None,
        provider=stored.provider if stored else None,
        model=stored.model if stored else None,
        actions_enabled=bool(stored and stored.actions_enabled),
        subscription_available=coach_settings.provider_available("subscription"),
        api_key_available=coach_settings.provider_available("api_key"),
    )


@router.put("/settings", response_model=StatusResponse, dependencies=[Depends(require_installed)])
def put_settings(
    payload: SettingsPayload,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> StatusResponse:
    try:
        coach_settings.save_settings(
            db,
            user_id,
            provider=payload.provider,
            model=payload.model,
            actions_enabled=payload.actions_enabled,
            secret=payload.secret,
        )
    except coach_settings.CoachAISettingsError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return get_status(user_id, db)


@router.delete("/settings", status_code=204, dependencies=[Depends(require_installed)])
def delete_settings(
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> Response:
    coach_settings.delete_settings(db, user_id)
    return Response(status_code=204)


@router.post("/settings/test", dependencies=[Depends(require_installed)])
def test_settings(
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> dict:
    account = coach_settings.load_account(db, user_id)
    if account is None:
        raise HTTPException(status_code=400, detail="Branche d'abord ton compte IA.")
    try:
        return chat.check_account(account)
    except CoachAIError as error:
        return {"ok": False, "message": str(error), "kind": error.kind}


class LoginFinishPayload(BaseModel):
    code: str = Field(min_length=1, max_length=subscription_login.MAX_CODE_CHARS)
    model: Literal["opus", "sonnet", "haiku"] | None = None


def _require_subscription() -> None:
    if not coach_settings.provider_available("subscription"):
        raise HTTPException(status_code=409, detail="Claude Code n'est pas installé sur ce serveur.")


@router.post("/subscription/login", dependencies=[Depends(require_installed), Depends(_require_subscription)])
def start_subscription_login(user_id: UUID = Depends(get_current_user_id)) -> dict:
    """Lance ``claude setup-token`` sur le serveur et rend le lien de connexion à Claude."""

    try:
        return {"url": subscription_login.start_login(str(user_id))}
    except CoachAIError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@router.post(
    "/subscription/login/finish",
    response_model=StatusResponse,
    dependencies=[Depends(require_installed), Depends(_require_subscription)],
)
def finish_subscription_login(
    payload: LoginFinishPayload,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> StatusResponse:
    """Transmet le code de validation ; le jeton obtenu est enregistré chiffré, jamais renvoyé."""

    try:
        token = subscription_login.finish_login(str(user_id), payload.code)
    except CoachAIError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    stored = coach_settings.stored_settings(db, user_id)
    try:
        coach_settings.save_settings(
            db,
            user_id,
            provider="subscription",
            model=payload.model or (stored.model if stored else coach_settings.DEFAULT_MODEL),
            actions_enabled=stored.actions_enabled if stored else True,
            secret=token,
        )
    except coach_settings.CoachAISettingsError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return get_status(user_id, db)


@router.delete("/subscription/login", status_code=204, dependencies=[Depends(require_installed)])
def cancel_subscription_login(user_id: UUID = Depends(get_current_user_id)) -> Response:
    subscription_login.cancel_login(str(user_id))
    return Response(status_code=204)


@router.get("/conversations", response_model=list[ConversationSummary], dependencies=[Depends(require_installed)])
def get_conversations(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[ConversationSummary]:
    return [
        ConversationSummary(id=item.id, title=item.title, updated_at=item.updated_at)
        for item in chat.list_conversations(db, athlete_profile_id)
    ]


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationResponse,
    dependencies=[Depends(require_installed)],
)
def get_conversation(
    conversation_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ConversationResponse:
    try:
        conversation = chat.get_conversation(db, athlete_profile_id, conversation_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        updated_at=conversation.updated_at,
        messages=[
            MessageResponse(
                id=message.id,
                role=message.role,
                content=message.content,
                created_at=message.created_at,
                error=bool((message.meta or {}).get("error")),
            )
            for message in chat.conversation_messages(db, conversation.id)
        ],
    )


@router.delete("/conversations/{conversation_id}", status_code=204, dependencies=[Depends(require_installed)])
def delete_conversation(
    conversation_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    try:
        chat.delete_conversation(db, athlete_profile_id, conversation_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return Response(status_code=204)


@router.delete("/conversations", dependencies=[Depends(require_installed)])
def delete_conversations(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    return {"deleted": chat.delete_all_conversations(db, athlete_profile_id)}


def _sse(events: Iterator[tuple[str, dict]]) -> Iterator[str]:
    for name, data in events:
        yield f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/chat", dependencies=[Depends(require_installed)])
def post_chat(
    payload: ChatPayload,
    user_id: UUID = Depends(get_current_user_id),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    try:
        turn = chat.prepare_turn(
            db,
            user_id=user_id,
            athlete_profile_id=athlete_profile_id,
            conversation_id=payload.conversation_id,
            text=payload.message,
            page=payload.page.model_dump(exclude_none=True) if payload.page else None,
        )
    except chat.CoachAIUnavailableError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    bind = db.get_bind()
    return StreamingResponse(
        _sse(chat.stream_turn(turn, lambda: Session(bind=bind))),
        media_type="text/event-stream",
        # nginx relaie le flux sans le garder en mémoire (pas de réglage serveur à changer).
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
