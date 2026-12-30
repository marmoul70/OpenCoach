"""CoachIA : réglages du compte IA, conversations et réponses au fil de l'eau.

Toutes les routes sauf ``/status`` répondent 404 tant que l'instance n'est
pas installée avec ``--ia`` : sans IA, OpenCoach reste tel qu'avant.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import date, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.api import session_change as session_change_api
from opencoach.api import session_swap as session_swap_api
from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
from opencoach.database.models.daily_checkin import DailyCheckIn
from opencoach.database.models.planned_route import PlannedRoute
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.integrations.coach_ai import subscription_login
from opencoach.integrations.coach_ai.base import CoachAIError
from opencoach.services.coach_ai import chat, memory
from opencoach.services import reminders as reminder_service
from opencoach.services.coach_ai import settings as coach_settings
from opencoach.services.coach_ai.actions import (
    HORIZON_DAYS,
    MAX_ROUTES,
    ActionCatalog,
    ReminderChoice,
    RouteChoice,
    build_catalog,
    upcoming_sessions,
)
from opencoach.services.session_change import SessionChangeService
from opencoach.services.session_swap import SessionSwapService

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
    tone: str = "equilibre"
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
    # Actions proposées par CoachIA, vérifiées par le serveur, avec le choix de l'athlète.
    proposals: list[dict] = Field(default_factory=list)


class ProposalStatePayload(BaseModel):
    state: Literal["applied", "declined"]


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
        tone=(stored.tone if stored and stored.tone else "equilibre"),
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


class TonePayload(BaseModel):
    tone: Literal["equilibre", "bienveillant", "exigeant", "motivant", "direct", "pedagogue"]


@router.put("/tone", response_model=StatusResponse, dependencies=[Depends(require_installed)])
def put_tone(
    payload: TonePayload,
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> StatusResponse:
    """Ton des réponses, changeable à tout moment sans toucher au compte."""

    try:
        coach_settings.save_tone(db, user_id, payload.tone)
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
    q: str | None = Query(default=None, max_length=100),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[ConversationSummary]:
    return [
        ConversationSummary(id=item.id, title=item.title, updated_at=item.updated_at)
        for item in chat.list_conversations(db, athlete_profile_id, q)
    ]


class MemoryPayload(BaseModel):
    text: str = Field(min_length=1, max_length=300)


class MemoryResponse(BaseModel):
    id: UUID
    text: str
    created_at: datetime


@router.get("/memories", response_model=list[MemoryResponse], dependencies=[Depends(require_installed)])
def get_memories(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[MemoryResponse]:
    return [MemoryResponse(id=item.id, text=item.text, created_at=item.created_at) for item in memory.list_memories(db, athlete_profile_id)]


@router.post("/memories", response_model=MemoryResponse, dependencies=[Depends(require_installed)])
def post_memory(
    payload: MemoryPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> MemoryResponse:
    """Enregistre une note validée par l'athlète (carte « Retenir » ou Réglages)."""

    try:
        item = memory.add_memory(db, athlete_profile_id, payload.text)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    return MemoryResponse(id=item.id, text=item.text, created_at=item.created_at)


@router.delete("/memories/{memory_id}", status_code=204, dependencies=[Depends(require_installed)])
def remove_memory(
    memory_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    try:
        memory.delete_memory(db, athlete_profile_id, memory_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return Response(status_code=204)


class PageConversation(BaseModel):
    id: UUID | None


@router.get("/conversations/for-page", response_model=PageConversation, dependencies=[Depends(require_installed)])
def get_page_conversation(
    kind: str = Query(pattern="^(session|activity|race)$"),
    id: str = Query(min_length=1, max_length=100),
    provider: str | None = Query(default=None, max_length=40),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> PageConversation:
    """Discussion déjà ouverte depuis cette séance, sortie ou course : reprise à la réouverture."""

    found = chat.conversation_for_page(db, athlete_profile_id, kind, id, provider)
    return PageConversation(id=found.id if found else None)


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
                proposals=list((message.meta or {}).get("proposals") or []),
            )
            for message in chat.conversation_messages(db, conversation.id)
        ],
    )


@router.put(
    "/messages/{message_id}/proposals/{proposal_id}",
    dependencies=[Depends(require_installed)],
)
def put_proposal_state(
    message_id: UUID,
    proposal_id: str,
    payload: ProposalStatePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Garde sur la carte le choix de l'athlète : appliquée ou refusée."""

    try:
        return chat.set_proposal_state(db, athlete_profile_id, message_id, proposal_id[:12], payload.state)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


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
    change_service: SessionChangeService = Depends(session_change_api._service),
    swap_service: SessionSwapService = Depends(session_swap_api._service),
) -> StreamingResponse:
    def catalog_builder() -> ActionCatalog:
        # Seulement les choix que les règles d'OpenCoach permettent déjà, séance par séance.
        today = date.today()
        sessions = SqlTrainingSessionRepository(db).list_sessions_between(
            athlete_profile_id, today, today + timedelta(days=HORIZON_DAYS)
        )
        upcoming = upcoming_sessions(sessions, today)
        routes = db.execute(
            select(PlannedRoute.id, PlannedRoute.name, PlannedRoute.distance_km, PlannedRoute.elevation_gain_m)
            .where(PlannedRoute.athlete_profile_id == athlete_profile_id)
            .order_by(PlannedRoute.updated_at.desc())
            .limit(MAX_ROUTES)
        ).all()
        linked = db.execute(
            select(TrainingSessionModel.id, TrainingSessionModel.planned_route_id).where(
                TrainingSessionModel.athlete_profile_id == athlete_profile_id,
                TrainingSessionModel.id.in_([session.id for session in upcoming]),
                TrainingSessionModel.planned_route_id.is_not(None),
            )
        ).all()
        checkin = db.scalar(
            select(DailyCheckIn).where(DailyCheckIn.athlete_profile_id == athlete_profile_id, DailyCheckIn.date == today)
        )
        return build_catalog(
            upcoming,
            change_options=lambda session: change_service.options(session.id, "plan")[1],
            swap_options=lambda session: swap_service.options(session.id),
            routes=[RouteChoice(str(row.id), row.name, row.distance_km, row.elevation_gain_m) for row in routes],
            current_routes={str(row.id): str(row.planned_route_id) for row in linked},
            checkin=checkin,
            checkin_allowed=True,
            reminders=[
                ReminderChoice(str(row.id), row.title, row.remind_on, row.remind_at)
                for row in reminder_service.list_reminders(db, athlete_profile_id)
                if row.sent_at is None
            ],
            now=reminder_service.local_now(),
        )

    try:
        turn = chat.prepare_turn(
            db,
            user_id=user_id,
            athlete_profile_id=athlete_profile_id,
            conversation_id=payload.conversation_id,
            text=payload.message,
            page=payload.page.model_dump(exclude_none=True) if payload.page else None,
            catalog_builder=catalog_builder,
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
