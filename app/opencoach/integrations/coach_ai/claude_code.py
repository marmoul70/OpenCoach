"""Mode abonnement : Claude Code lancé en mode non interactif, bridé.

Chaque appel part d'un dossier temporaire vide (configuration, dossier
personnel et dossier de travail) avec le seul jeton de l'athlète
(``claude setup-token``). Claude Code n'a aucun outil, aucun réglage local,
aucun serveur MCP et n'enregistre rien : il ne peut que répondre en texte.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import threading
from collections.abc import Iterator
from pathlib import Path

from .base import ChatMessage, CoachAIError, Finished, TextDelta, TIMEOUT_SECONDS


def claude_binary() -> str | None:
    """Claude Code installé par ``install.sh --ia`` (``~/.local/bin``), ou chemin imposé."""

    configured = os.getenv("OPENCOACH_IA_CLAUDE_BIN", "").strip()
    if configured:
        return configured if Path(configured).is_file() else None
    found = shutil.which("claude")
    if found:
        return found
    local = Path.home() / ".local" / "bin" / "claude"
    return str(local) if local.is_file() else None


def transcript(messages: list[ChatMessage]) -> str:
    """Conversation passée en texte : Claude Code ne garde rien d'un appel à l'autre."""

    *previous, last = messages
    if not previous:
        return last.content
    lines = ["Conversation jusqu'ici :"]
    for message in previous:
        who = "Athlète" if message.role == "user" else "CoachIA"
        lines.append(f"{who} : {message.content}")
    lines.append("")
    lines.append("Nouveau message de l'athlète :")
    lines.append(last.content)
    return "\n".join(lines)


def _error_kind(text: str) -> tuple[str, str]:
    lowered = text.lower()
    if any(word in lowered for word in ("not logged in", "401", "invalid bearer", "authenticat", "oauth")):
        return "auth", "Ton jeton d'abonnement est refusé. Crée-en un nouveau avec « claude setup-token »."
    if any(word in lowered for word in ("rate limit", "usage limit", "limit reached", "429")):
        return "quota", "La limite de ton abonnement Claude est atteinte. Réessaie plus tard."
    return "failed", "CoachIA n'a pas pu répondre. Réessaie dans un instant."


class ClaudeCodeProvider:
    """Appelle ``claude -p`` avec le jeton d'abonnement de l'athlète."""

    def __init__(self, token: str, *, binary: str | None = None) -> None:
        self._token = token
        self._binary = binary

    def stream(self, *, system: str, messages: list[ChatMessage], model: str) -> Iterator[TextDelta | Finished]:
        binary = self._binary or claude_binary()
        if binary is None:
            raise CoachAIError(
                "Claude Code n'est pas installé sur ce serveur (installation avec --ia).", "unavailable"
            )
        with tempfile.TemporaryDirectory(prefix="opencoach-ia-") as folder:
            root = Path(folder)
            work = root / "travail"
            work.mkdir()
            prompt_file = root / "consignes.txt"
            prompt_file.write_text(system, encoding="utf-8")
            environment = {
                "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
                "HOME": str(root),
                "LANG": "C.UTF-8",
                "CLAUDE_CONFIG_DIR": str(root / "config"),
                "CLAUDE_CODE_OAUTH_TOKEN": self._token,
                "DISABLE_AUTOUPDATER": "1",
                "DISABLE_TELEMETRY": "1",
            }
            command = [
                binary, "-p",
                "--model", model,
                "--tools", "",
                "--setting-sources", "",
                "--strict-mcp-config",
                "--disable-slash-commands",
                "--no-session-persistence",
                "--system-prompt-file", str(prompt_file),
                "--output-format", "stream-json",
                "--verbose",
                "--include-partial-messages",
            ]
            yield from self._run(command, environment, work, transcript(messages))

    def _run(self, command, environment, work, prompt) -> Iterator[TextDelta | Finished]:
        process = subprocess.Popen(
            command,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            cwd=work,
            env=environment,
            text=True,
            encoding="utf-8",
        )
        timed_out = threading.Event()

        def stop() -> None:
            timed_out.set()
            process.kill()

        timer = threading.Timer(TIMEOUT_SECONDS, stop)
        timer.start()
        limits: dict[str, float] | None = None
        rejected = False
        result: dict | None = None
        model: str | None = None
        try:
            assert process.stdin is not None and process.stdout is not None
            process.stdin.write(prompt)
            process.stdin.close()
            for line in process.stdout:
                try:
                    event = json.loads(line)
                except ValueError:
                    continue
                kind = event.get("type")
                if kind == "stream_event":
                    delta = (event.get("event") or {}).get("delta") or {}
                    if delta.get("type") == "text_delta" and delta.get("text"):
                        yield TextDelta(delta["text"])
                elif kind == "system" and event.get("subtype") == "init":
                    model = event.get("model")
                elif kind == "rate_limit_event":
                    info = event.get("rate_limit_info") or {}
                    rejected = rejected or info.get("status") == "rejected"
                    windows = info.get("unifiedWindows") or {}
                    limits = {
                        name: float(window["utilization"])
                        for name, window in windows.items()
                        if isinstance(window, dict) and isinstance(window.get("utilization"), (int, float))
                    } or limits
                elif kind == "result":
                    result = event
            process.wait()
        finally:
            timer.cancel()
            if process.poll() is None:
                process.kill()
                process.wait()
        if timed_out.is_set():
            raise CoachAIError("CoachIA a mis trop de temps à répondre. Réessaie.", "timeout")
        if rejected:
            raise CoachAIError("La limite de ton abonnement Claude est atteinte. Réessaie plus tard.", "quota")
        if result is None:
            raise CoachAIError("CoachIA n'a pas pu répondre. Réessaie dans un instant.")
        if result.get("is_error"):
            kind, message = _error_kind(str(result.get("result") or result.get("subtype") or ""))
            raise CoachAIError(message, kind)  # type: ignore[arg-type]
        usage = {
            name: value
            for name, value in (result.get("usage") or {}).items()
            if isinstance(value, int)
        }
        yield Finished(model=model, usage=usage, limits=limits)
