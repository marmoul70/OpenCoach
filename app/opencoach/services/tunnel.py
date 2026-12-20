"""Accès internet par un tunnel Cloudflare, réglé dans Administration.

cloudflared tourne dans un service de l'utilisateur (``opencoach-tunnel``,
installé sans sudo par ``scripts/maintenance/install-cloudflared.sh``) et lit
son jeton dans ``~/.config/opencoach/tunnel-token`` (600). Le jeton n'est
jamais renvoyé ni journalisé.

Un nouveau jeton est d'abord essayé par un connecteur temporaire, à côté du
tunnel en place : il ne remplace l'ancien que si Cloudflare l'accepte et que
la connexion s'établit. Un jeton faux ne coupe donc jamais l'accès.
"""

from __future__ import annotations

import base64
import binascii
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

UNIT = "opencoach-tunnel.service"
LEGACY_UNIT = "cloudflared.service"
# Hors de la plage par défaut de cloudflared (20241-20245), prise par un ancien tunnel.
METRICS_PORT = 20251
TRIAL_PORT = 20252
TRIAL_SECONDS = 30
_TOKEN = re.compile(r"eyJ[A-Za-z0-9+/=_-]{40,}")
_trial_lock = threading.Lock()


class TunnelError(RuntimeError):
    """Action impossible (message pour l'administrateur, sans le jeton)."""


def extract_token(raw: str) -> str:
    """Jeton seul, même collé avec la commande « cloudflared service install … »."""

    match = _TOKEN.search(raw or "")
    if match is None or tunnel_id(match.group(0)) is None:
        raise TunnelError(
            "Ce n'est pas un jeton de tunnel Cloudflare : copie la commande d'installation "
            "affichée par Cloudflare (elle contient un long texte commençant par « eyJ »)."
        )
    return match.group(0)


def tunnel_id(token: str) -> str | None:
    try:
        padded = token + "=" * (-len(token) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.replace("+", "-").replace("/", "_")))
    except (binascii.Error, ValueError, UnicodeDecodeError):
        return None
    if not isinstance(payload, dict) or not all(isinstance(payload.get(key), str) for key in ("a", "t", "s")):
        return None
    return payload["t"]


@dataclass(slots=True)
class TunnelSystem:
    """Accès au système (remplacé en test)."""

    home: Path = field(default_factory=Path.home)

    @property
    def token_path(self) -> Path:
        return self.home / ".config" / "opencoach" / "tunnel-token"

    def binary(self) -> Path | None:
        local = self.home / ".local" / "bin" / "cloudflared"
        if local.exists():
            return local
        found = shutil.which("cloudflared")
        return Path(found) if found else None

    def systemctl(self, *arguments: str, user: bool = True) -> tuple[int, str]:
        uid = os.getuid()
        env = {
            **os.environ,
            "XDG_RUNTIME_DIR": f"/run/user/{uid}",
            "DBUS_SESSION_BUS_ADDRESS": f"unix:path=/run/user/{uid}/bus",
        }
        command = ["systemctl", *(["--user"] if user else []), *arguments]
        try:
            result = subprocess.run(command, capture_output=True, text=True, timeout=15, env=env)
        except (OSError, subprocess.SubprocessError) as exc:
            raise TunnelError("Impossible de piloter le service du tunnel.") from exc
        return result.returncode, (result.stdout + result.stderr).strip()

    def connections(self, port: int) -> int | None:
        """Connexions ouvertes vers Cloudflare, ou None si cloudflared ne répond pas."""

        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/ready", timeout=2) as response:
                body = response.read()
        except urllib.error.HTTPError as exc:  # 503 tant que rien n'est connecté
            body = exc.read()
        except (OSError, ValueError):
            return None
        try:
            return int(json.loads(body).get("readyConnections", 0))
        except (ValueError, AttributeError, TypeError):
            return 0

    def start_trial(self, binary: Path, token_file: Path, port: int, log: Path) -> subprocess.Popen:
        with log.open("wb") as output:
            return subprocess.Popen(
                [str(binary), "--no-autoupdate", "tunnel", "--metrics", f"127.0.0.1:{port}", "run", "--token-file", str(token_file)],
                stdout=output, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
            )

    def sleep(self, seconds: float) -> None:
        time.sleep(seconds)


def _write_private(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(path.parent, 0o700)
    temporary = path.with_name(f".{path.name}.partiel")
    descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
        handle.write(text)
    temporary.replace(path)


def _stored_token(system: TunnelSystem) -> str | None:
    try:
        return system.token_path.read_text(encoding="utf-8").strip() or None
    except OSError:
        return None


def status(system: TunnelSystem | None = None) -> dict:
    system = system or TunnelSystem()
    token = _stored_token(system)
    installed = system.binary() is not None
    _code, state = system.systemctl("is-active", UNIT) if installed else (3, "inactive")
    connections = system.connections(METRICS_PORT) if state == "active" else None
    _legacy_code, legacy = system.systemctl("is-active", LEGACY_UNIT, user=False)
    return {
        "installed": installed,
        "has_token": token is not None,
        "tunnel_id": tunnel_id(token) if token else None,
        "service": state.splitlines()[0] if state else "inactive",
        "connections": connections or 0,
        "connected": bool(connections),
        # Ancien service système (installé avec sudo) encore actif.
        "legacy_active": legacy.startswith("active"),
    }


def _trial_message(log: Path) -> str:
    try:
        text = log.read_text(encoding="utf-8", errors="replace")
    except OSError:
        text = ""
    lowered = text.lower()
    refused = ("unauthorized", "invalid tunnel secret", "tunnel not found", "failed to get tunnel", "error from server side")
    if any(sign in lowered for sign in refused):
        return "Cloudflare refuse ce jeton : vérifie que le tunnel existe encore et recopie le jeton."
    return "Le tunnel ne s'est pas connecté en 30 s : vérifie l'accès internet de la VM puis réessaie."


def save_token(raw: str, system: TunnelSystem | None = None, *, trial_seconds: int = TRIAL_SECONDS) -> dict:
    """Essaie le jeton puis, s'il se connecte, le garde et (re)lance le tunnel."""

    system = system or TunnelSystem()
    token = extract_token(raw)
    binary = system.binary()
    if binary is None:
        raise TunnelError("cloudflared n'est pas installé : lance ./scripts/maintenance/install-cloudflared.sh (sans sudo).")
    if not _trial_lock.acquire(blocking=False):
        raise TunnelError("Un essai de jeton est déjà en cours.")
    try:
        with tempfile.TemporaryDirectory(prefix="opencoach-tunnel-") as folder:
            os.chmod(folder, 0o700)
            trial_token = Path(folder) / "token"
            log = Path(folder) / "log"
            _write_private(trial_token, token)
            process = system.start_trial(binary, trial_token, TRIAL_PORT, log)
            connected = False
            try:
                for _ in range(trial_seconds):
                    system.sleep(1)
                    if (system.connections(TRIAL_PORT) or 0) > 0:
                        connected = True
                        break
                    if process.poll() is not None:
                        break
            finally:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
            if not connected:
                raise TunnelError(_trial_message(log))
        _write_private(system.token_path, token)
    finally:
        _trial_lock.release()
    return restart(system)


def restart(system: TunnelSystem | None = None) -> dict:
    system = system or TunnelSystem()
    if _stored_token(system) is None:
        raise TunnelError("Aucun jeton enregistré.")
    system.systemctl("enable", UNIT)
    code, output = system.systemctl("restart", UNIT)
    if code != 0:
        raise TunnelError("Le service du tunnel ne démarre pas : relance ./scripts/maintenance/install-cloudflared.sh.")
    for _ in range(15):
        system.sleep(1)
        if (system.connections(METRICS_PORT) or 0) > 0:
            break
    return status(system)


def stop(system: TunnelSystem | None = None) -> dict:
    system = system or TunnelSystem()
    system.systemctl("disable", "--now", UNIT)
    return status(system)
