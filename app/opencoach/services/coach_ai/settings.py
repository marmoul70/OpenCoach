"""CoachIA : installation sur l'instance et compte IA de chaque utilisateur."""

from __future__ import annotations

import os
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import CoachAISettings
from opencoach.integrations.coach_ai.anthropic_api import AnthropicApiProvider, api_library_available
from opencoach.integrations.coach_ai.base import MODELS, ChatProvider
from opencoach.integrations.coach_ai.claude_code import ClaudeCodeProvider, claude_binary
from opencoach.security import SecretCipher

PROVIDERS = ("subscription", "api_key")
DEFAULT_MODEL = "opus"


class CoachAISettingsError(ValueError):
    """Réglage refusé, expliqué à l'athlète."""


def coach_ai_installed() -> bool:
    """Instance installée avec ``--ia`` : sans ça, CoachIA n'existe pas."""

    return os.getenv("OPENCOACH_IA_ENABLED", "").strip().lower() in {"1", "true", "yes", "oui"}


def provider_available(provider: str) -> bool:
    if provider == "subscription":
        return claude_binary() is not None
    if provider == "api_key":
        return api_library_available()
    return False


@dataclass(frozen=True, slots=True)
class CoachAIAccount:
    provider: str
    model: str
    actions_enabled: bool
    secret: str
    tone: str = "equilibre"


def stored_settings(db: Session, user_id: UUID) -> CoachAISettings | None:
    return db.scalar(select(CoachAISettings).where(CoachAISettings.user_id == user_id))


def load_account(db: Session, user_id: UUID) -> CoachAIAccount | None:
    """Compte prêt à l'emploi (secret déchiffré), ou None s'il n'est pas branché."""

    stored = stored_settings(db, user_id)
    if stored is None:
        return None
    return CoachAIAccount(
        provider=stored.provider,
        model=stored.model,
        actions_enabled=stored.actions_enabled,
        secret=SecretCipher.from_env().decrypt(stored.encrypted_secret),
        tone=stored.tone or "equilibre",
    )


def _check_secret(provider: str, secret: str) -> str:
    cleaned = "".join(secret.split())
    if not cleaned:
        raise CoachAISettingsError("Colle ton jeton ou ta clé.")
    if provider == "subscription" and not cleaned.startswith("sk-ant-oat"):
        raise CoachAISettingsError(
            "Ce n'est pas un jeton d'abonnement : il commence par « sk-ant-oat » (commande « claude setup-token »)."
        )
    if provider == "api_key" and not cleaned.startswith("sk-ant-api"):
        raise CoachAISettingsError("Ce n'est pas une clé API Anthropic : elle commence par « sk-ant-api ».")
    return cleaned


def save_settings(
    db: Session,
    user_id: UUID,
    *,
    provider: str,
    model: str,
    actions_enabled: bool,
    secret: str | None,
) -> CoachAISettings:
    """Enregistre le compte ; ``secret`` vide = inchangé, seulement pour le même mode."""

    if provider not in PROVIDERS:
        raise CoachAISettingsError("Choisis l'abonnement Claude ou une clé API.")
    if model not in MODELS:
        raise CoachAISettingsError("Modèle inconnu.")
    stored = stored_settings(db, user_id)
    if secret and secret.strip():
        encrypted = SecretCipher.from_env().encrypt(_check_secret(provider, secret))
    elif stored is not None and stored.provider == provider:
        encrypted = stored.encrypted_secret
    else:
        raise CoachAISettingsError("Colle ton jeton ou ta clé.")
    if stored is None:
        stored = CoachAISettings(user_id=user_id, provider=provider, encrypted_secret=encrypted)
        db.add(stored)
    stored.provider = provider
    stored.encrypted_secret = encrypted
    stored.model = model
    stored.actions_enabled = actions_enabled
    db.commit()
    return stored


def save_tone(db: Session, user_id: UUID, tone: str) -> CoachAISettings:
    """Change seulement le ton (le compte doit être branché)."""

    from opencoach.services.coach_ai.tones import TONES

    if tone not in TONES:
        raise CoachAISettingsError("Ton inconnu.")
    stored = stored_settings(db, user_id)
    if stored is None:
        raise CoachAISettingsError("Branche d'abord ton compte IA.")
    stored.tone = tone
    db.commit()
    return stored


def delete_settings(db: Session, user_id: UUID) -> None:
    stored = stored_settings(db, user_id)
    if stored is not None:
        db.delete(stored)
        db.commit()


def build_provider(account: CoachAIAccount) -> ChatProvider:
    """Point d'entrée unique, remplacé par un faux Claude dans les tests."""

    if account.provider == "subscription":
        return ClaudeCodeProvider(account.secret)
    return AnthropicApiProvider(account.secret)
