"""Connexion à l'abonnement Claude depuis OpenCoach, sans terminal.

Le serveur lance ``claude setup-token`` dans un pseudo-terminal, dans un
dossier temporaire vide, et lit le lien de connexion qu'il affiche.
L'athlète se connecte à Claude dans son navigateur, recopie le code de
validation dans OpenCoach, et le serveur le transmet à la commande, qui
affiche le jeton. Le jeton est enregistré chiffré, jamais renvoyé.

Cette lecture dépend de ce qu'affiche Claude Code : si une mise à jour la
casse, coller un jeton reste possible dans Réglages → CoachIA.
"""

from __future__ import annotations

import fcntl
import os
import pty
import re
import select
import shutil
import signal
import struct
import subprocess
import tempfile
import termios
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path

from .base import CoachAIError
from .claude_code import claude_binary


URL_TIMEOUT_SECONDS = 30
TOKEN_TIMEOUT_SECONDS = 60
ENTER_DELAY_SECONDS = 0.5
ENTER_MAX_DELAY_SECONDS = 3.0
# Un parcours abandonné est arrêté au bout de 10 minutes.
FLOW_LIFETIME_SECONDS = 600
MAX_CODE_CHARS = 500

_URL = re.compile(r"https://claude\.(?:ai|com)/[^\s\x07\x1b\"'<>]*oauth/authorize[^\s\x07\x1b\"'<>]*")
_TOKEN = re.compile(r"sk-ant-oat[0-9A-Za-z_-]{20,}")
_ANSI = re.compile(r"\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b[@-Z\\-_]")
_FAILURE = re.compile(r"\b(error|invalid|failed|expired|erreur)\b", re.IGNORECASE)


def readable(text: str) -> str:
    """Sortie du terminal sans séquences de contrôle."""

    return _ANSI.sub("", text).replace("\r", "")


def find_url(raw: str) -> str | None:
    match = _URL.search(raw)
    return match.group(0) if match else None


def find_token(raw: str) -> str | None:
    # Les espaces de l'écran sont parfois des déplacements du curseur : on les rend en espaces,
    # pour ne pas coller le jeton au mot qui suit.
    match = _TOKEN.search(_ANSI.sub(" ", raw))
    return match.group(0) if match else None


@dataclass
class _Flow:
    process: subprocess.Popen
    master: int
    folder: str
    started: float = field(default_factory=time.monotonic)
    output: str = ""

    def read(self, timeout: float) -> bool:
        """Lit ce qui arrive ; False si la commande s'est arrêtée."""

        ready, _, _ = select.select([self.master], [], [], timeout)
        if not ready:
            return self.process.poll() is None
        try:
            chunk = os.read(self.master, 65536)
        except OSError:
            return False
        if not chunk:
            return False
        self.output += chunk.decode("utf-8", errors="replace")
        return True

    def close(self) -> None:
        if self.process.poll() is None:
            try:
                os.killpg(self.process.pid, signal.SIGKILL)
            except OSError:
                pass
        try:
            self.process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            pass
        try:
            os.close(self.master)
        except OSError:
            pass
        shutil.rmtree(self.folder, ignore_errors=True)


_flows: dict[str, _Flow] = {}
_lock = threading.Lock()


def _forget_expired() -> None:
    now = time.monotonic()
    for key, flow in list(_flows.items()):
        if now - flow.started > FLOW_LIFETIME_SECONDS:
            _flows.pop(key).close()


def _spawn(binary: str) -> _Flow:
    folder = tempfile.mkdtemp(prefix="opencoach-ia-login-")
    home = Path(folder) / "home"
    config = Path(folder) / "config"
    work = Path(folder) / "work"
    for path in (home, config, work):
        path.mkdir(mode=0o700)
    env = {
        "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
        "HOME": str(home),
        "LANG": os.environ.get("LANG", "C.UTF-8"),
        "TERM": "xterm-256color",
        "CLAUDE_CONFIG_DIR": str(config),
        # Pas de navigateur sur le serveur : la commande affiche le lien.
        "BROWSER": "/bin/false",
        "DISABLE_AUTOUPDATER": "1",
        "DISABLE_TELEMETRY": "1",
    }
    master, slave = pty.openpty()
    # Terminal très large : le lien et le jeton tiennent sur une ligne.
    fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 50, 2000, 0, 0))
    try:
        process = subprocess.Popen(
            [binary, "setup-token"],
            stdin=slave, stdout=slave, stderr=slave,
            cwd=work, env=env, start_new_session=True, close_fds=True,
        )
    except OSError as error:
        os.close(master)
        os.close(slave)
        shutil.rmtree(folder, ignore_errors=True)
        raise CoachAIError("Impossible de lancer Claude Code sur ce serveur.", "unavailable") from error
    os.close(slave)
    return _Flow(process=process, master=master, folder=folder)


def start_login(key: str, *, binary: str | None = None) -> str:
    """Lance la connexion et rend le lien à ouvrir. Un seul parcours par compte."""

    binary = binary or claude_binary()
    if binary is None:
        raise CoachAIError("Claude Code n'est pas installé sur ce serveur (installation avec --ia).", "unavailable")
    with _lock:
        _forget_expired()
        previous = _flows.pop(key, None)
    if previous:
        previous.close()
    flow = _spawn(binary)
    deadline = time.monotonic() + URL_TIMEOUT_SECONDS
    seen: float | None = None
    while time.monotonic() < deadline:
        url = find_url(flow.output)
        if url and seen is None:
            seen = time.monotonic()
        # Le lien est complet quand la commande attend le code (ou 3 s après son affichage).
        if url and ("paste" in readable(flow.output).lower() or time.monotonic() - seen > 3):
            with _lock:
                _flows[key] = flow
            return url
        if not flow.read(0.5):
            break
    flow.close()
    raise CoachAIError(
        "Claude Code n'a pas donné de lien de connexion. Colle plutôt un jeton créé avec « claude setup-token ».",
        "failed",
    )


def finish_login(key: str, code: str) -> str:
    """Transmet le code de validation et rend le jeton créé (jamais affiché à l'athlète)."""

    code = code.strip()
    if not code or len(code) > MAX_CODE_CHARS or any(ord(char) < 32 for char in code):
        raise CoachAIError("Ce code n'est pas valable : recopie-le en entier.", "auth")
    # Un e-mail ou des mots glissés par le navigateur : jamais envoyés à Claude (le parcours reste ouvert).
    if "@" in code or any(char.isspace() for char in code):
        raise CoachAIError("Ce n'est pas le code de Claude : colle le code affiché après ta connexion.", "auth")
    with _lock:
        _forget_expired()
        flow = _flows.pop(key, None)
    if flow is None:
        raise CoachAIError("La connexion a expiré : relance-la.", "timeout")
    try:
        # Le code puis Entrée, séparément : arrivés ensemble, Claude Code les prend pour un
        # collage et garde Entrée dans le texte, puis attend sans fin (vu le 2026-12-20).
        before = len(flow.output)
        os.write(flow.master, code.encode())
        # Entrée seulement une fois le code affiché par Claude Code (0,5 s au moins,
        # 3 s au plus) : sur une machine chargée, 0,5 s ne suffisait pas toujours.
        start = time.monotonic()
        while time.monotonic() < start + ENTER_MAX_DELAY_SECONDS:
            flow.read(0.1)
            if time.monotonic() >= start + ENTER_DELAY_SECONDS and len(flow.output) > before:
                break
        mark = len(flow.output)
        os.write(flow.master, b"\r")
        deadline = time.monotonic() + TOKEN_TIMEOUT_SECONDS
        alive = True
        while time.monotonic() < deadline:
            token = find_token(flow.output[mark:])
            if token:
                # Attend la fin de la ligne : un jeton peut arriver en deux morceaux.
                flow.read(0.3)
                return find_token(flow.output[mark:]) or token
            # Code refusé : Claude Code propose de réessayer et ne s'arrête pas, inutile d'attendre.
            if not alive or _FAILURE.search(readable(flow.output[mark:])):
                break
            alive = flow.read(0.5)
        after = readable(flow.output[mark:])
        if _FAILURE.search(after) or not alive:
            raise CoachAIError("Claude a refusé ce code. Relance la connexion et recopie le nouveau code.", "auth")
        raise CoachAIError("Claude Code n'a pas répondu à temps. Relance la connexion.", "timeout")
    finally:
        flow.close()


def cancel_login(key: str) -> None:
    with _lock:
        flow = _flows.pop(key, None)
    if flow:
        flow.close()
