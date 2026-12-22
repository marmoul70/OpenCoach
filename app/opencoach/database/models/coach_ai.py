"""CoachIA : compte IA de chaque utilisateur et conversations gardées dans OpenCoach.

Facultatif : ces tables restent vides tant que l'instance n'est pas installée
avec ``--ia`` et que l'athlète n'a pas branché son propre compte.
"""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, LargeBinary, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class CoachAISettings(Base):
    """Compte IA d'un utilisateur : abonnement Claude ou clé API Anthropic."""

    __tablename__ = "coach_ai_settings"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    # "subscription" (jeton de ``claude setup-token``) ou "api_key".
    provider: Mapped[str] = mapped_column(String(20), nullable=False)
    # Chiffré avec OPENCOACH_SECRET_KEY, jamais renvoyé par l'API.
    encrypted_secret: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    # "opus", "sonnet" ou "haiku".
    model: Mapped[str] = mapped_column(String(20), nullable=False, default="opus")
    # L'athlète peut discuter sans jamais recevoir de proposition d'action.
    actions_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # Ton des réponses (voir services/coach_ai/tones.py) ; seule la façon de dire change.
    tone: Mapped[str] = mapped_column(String(20), nullable=False, default="equilibre", server_default="equilibre")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)


class CoachAIConversation(Base):
    """Une conversation avec CoachIA (gardée dans les sauvegardes)."""

    __tablename__ = "coach_ai_conversations"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)


class CoachAIMessage(Base):
    """Un message de l'athlète ou de CoachIA."""

    __tablename__ = "coach_ai_messages"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    conversation_id: Mapped[UUID] = mapped_column(
        ForeignKey("coach_ai_conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # "user" ou "assistant".
    role: Mapped[str] = mapped_column(String(10), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # Page d'où le message est parti (séance, sortie, course…).
    page: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Modèle, jetons, quota, erreur éventuelle.
    meta: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)


class CoachAIMemory(Base):
    """Ce que l'athlète a demandé à CoachIA de retenir (validé par lui, effaçable)."""

    __tablename__ = "coach_ai_memories"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    text: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
