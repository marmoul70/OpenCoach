"""Mode clé API : bibliothèque officielle ``anthropic``, payée à l'usage par l'athlète.

La bibliothèque n'est installée qu'avec ``--ia`` (extra ``ia`` de
``pyproject.toml``) : sans elle, ce mode est simplement indisponible.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from typing import Any

from .base import API_MODEL_IDS, ChatMessage, CoachAIError, Finished, TextDelta, TIMEOUT_SECONDS

MAX_TOKENS = 16000
# Repli côté serveur si un filtre de sécurité refuse à tort (Opus et Sonnet 5.5).
FALLBACK_BETA = "server-side-fallback-2026-07-01"


def api_library_available() -> bool:
    # Présence seulement : charger la bibliothèque prend plus d'une seconde.
    from importlib.util import find_spec

    try:
        return find_spec("anthropic") is not None
    except (ImportError, ValueError):
        return False


def _default_client(api_key: str) -> Any:
    try:
        import anthropic
    except ImportError as error:
        raise CoachAIError(
            "La bibliothèque Anthropic n'est pas installée sur ce serveur (installation avec --ia).",
            "unavailable",
        ) from error
    return anthropic.Anthropic(api_key=api_key, timeout=TIMEOUT_SECONDS, max_retries=1)


def api_messages(messages: list[ChatMessage]) -> list[dict[str, str]]:
    """La conversation commence toujours par l'athlète."""

    result = [{"role": message.role, "content": message.content} for message in messages]
    while result and result[0]["role"] != "user":
        result.pop(0)
    return result


def _translate(error: Exception) -> CoachAIError:
    try:
        import anthropic
    except ImportError:
        return CoachAIError("CoachIA n'a pas pu répondre. Réessaie dans un instant.")
    if isinstance(error, anthropic.AuthenticationError | anthropic.PermissionDeniedError):
        return CoachAIError("Ta clé API Anthropic est refusée. Vérifie-la dans Réglages → CoachIA.", "auth")
    if isinstance(error, anthropic.RateLimitError):
        return CoachAIError("Trop de demandes pour ta clé API en ce moment. Réessaie dans une minute.", "quota")
    if isinstance(error, anthropic.APITimeoutError):
        return CoachAIError("CoachIA a mis trop de temps à répondre. Réessaie.", "timeout")
    if isinstance(error, anthropic.APIConnectionError):
        return CoachAIError("Impossible de joindre Anthropic. Réessaie dans un instant.", "unavailable")
    if isinstance(error, anthropic.BadRequestError) and "credit" in str(error).lower():
        return CoachAIError("Ton compte Anthropic n'a plus de crédit.", "quota")
    return CoachAIError("CoachIA n'a pas pu répondre. Réessaie dans un instant.")


class AnthropicApiProvider:
    """Appelle l'API Messages avec la clé de l'athlète, réponse au fil de l'eau."""

    def __init__(self, api_key: str, *, client_factory: Callable[[str], Any] | None = None) -> None:
        self._api_key = api_key
        self._client_factory = client_factory or _default_client

    def stream(self, *, system: str, messages: list[ChatMessage], model: str) -> Iterator[TextDelta | Finished]:
        client = self._client_factory(self._api_key)
        model_id = API_MODEL_IDS.get(model, API_MODEL_IDS["opus"])
        request: dict[str, Any] = {
            "model": model_id,
            "max_tokens": MAX_TOKENS,
            "system": system,
            "messages": api_messages(messages),
            "output_config": {"effort": "medium"},
            # Consignes et situation de l'athlète relues d'un message à l'autre.
            "cache_control": {"type": "ephemeral"},
        }
        if model_id == API_MODEL_IDS["haiku"]:
            opener = client.messages.stream
        else:
            opener = client.beta.messages.stream
            request["betas"] = [FALLBACK_BETA]
            request["fallbacks"] = "default"
        try:
            with opener(**request) as stream:
                for text in stream.text_stream:
                    if text:
                        yield TextDelta(text)
                final = stream.get_final_message()
        except CoachAIError:
            raise
        except Exception as error:  # erreurs de la bibliothèque, traduites pour l'athlète
            raise _translate(error) from error
        if getattr(final, "stop_reason", None) == "refusal":
            raise CoachAIError("Claude a refusé de répondre à cette demande.", "refusal")
        usage_object = getattr(final, "usage", None)
        usage = {
            name: value
            for name in ("input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens")
            if isinstance(value := getattr(usage_object, name, None), int)
        }
        yield Finished(model=getattr(final, "model", model_id), usage=usage, limits=None)
