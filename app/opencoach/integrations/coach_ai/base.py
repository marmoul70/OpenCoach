"""Ce que les deux façons d'appeler Claude ont en commun."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Literal, Protocol

# Alias communs aux deux modes : Claude Code les comprend tels quels,
# l'API reçoit l'identifiant complet du modèle.
MODELS = ("opus", "sonnet", "haiku")
API_MODEL_IDS = {
    "opus": "claude-opus-5-5",
    "sonnet": "claude-sonnet-5-5",
    "haiku": "claude-haiku-5-5",
}
# Une réponse ne doit jamais bloquer un fil du serveur indéfiniment.
TIMEOUT_SECONDS = 180


@dataclass(frozen=True, slots=True)
class ChatMessage:
    role: Literal["user", "assistant"]
    content: str


@dataclass(frozen=True, slots=True)
class TextDelta:
    """Morceau de réponse, affiché au fil de l'eau."""

    text: str


@dataclass(frozen=True, slots=True)
class Finished:
    """Fin de la réponse : modèle, jetons et quota de l'abonnement s'il est connu."""

    model: str | None = None
    usage: dict[str, int] = field(default_factory=dict)
    # Part utilisée de l'abonnement, de 0 à 1 : {"five_hour": 0.4, "seven_day": 0.1}.
    limits: dict[str, float] | None = None


class CoachAIError(RuntimeError):
    """Échec expliqué à l'athlète, sans détail technique ni secret."""

    def __init__(
        self,
        message: str,
        kind: Literal["auth", "quota", "unavailable", "timeout", "refusal", "failed"] = "failed",
    ) -> None:
        super().__init__(message)
        self.kind = kind


class ChatProvider(Protocol):
    def stream(
        self,
        *,
        system: str,
        messages: list[ChatMessage],
        model: str,
    ) -> Iterator[TextDelta | Finished]:
        """Réponse au dernier message de ``messages``, morceau par morceau."""
        ...
