"""Appels à Claude pour CoachIA : abonnement (Claude Code) ou clé API Anthropic."""

from .base import (
    ChatMessage,
    ChatProvider,
    CoachAIError,
    Finished,
    TextDelta,
)

__all__ = ["ChatMessage", "ChatProvider", "CoachAIError", "Finished", "TextDelta"]
