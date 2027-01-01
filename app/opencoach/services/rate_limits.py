"""Limites de débit par compte.

OpenCoach s'ouvre à plusieurs athlètes sur une seule machine : un compte (ou un
appareil qui s'emballe) ne doit pas saturer le serveur ni les services gratuits
partagés (COROS, Intervals.icu, géocodage, itinéraires, Open Food Facts).

Fenêtre glissante en mémoire, par compte et par règle (un seul processus
uvicorn). Les bornes sont larges : un usage normal ne les approche jamais.
"""

from __future__ import annotations

import math
import re
import threading
import time
from collections import deque
from dataclasses import dataclass


@dataclass(frozen=True)
class Rule:
    name: str
    methods: frozenset[str]
    pattern: re.Pattern[str]
    limit: int
    window_seconds: int
    action: str  # « Trop de synchros » : début du message affiché


def _rule(name, methods, pattern, limit, window_seconds, action) -> Rule:
    return Rule(name, frozenset(methods.split()), re.compile(pattern), limit, window_seconds, action)


MINUTE, HOUR, DAY = 60, 3600, 86400

RULES: tuple[Rule, ...] = (
    _rule(
        "synchro", "POST",
        r"^/api/integrations/(coros|intervals)/sync(/start|/initial/start)?$",
        12, 10 * MINUTE, "Trop de synchros demandées",
    ),
    _rule(
        "essai", "POST",
        r"^/api/(integrations/(coros|intervals)/(test|connection/test(-saved)?)|push/test|coach-ai/settings/test"
        r"|backups/export/test|admin/(mail/test|monitoring/test/\w+))$",
        20, 10 * MINUTE, "Trop d'essais",
    ),
    _rule("e-mail", "POST", r"^/api/season-review/email$", 5, DAY, "Trop d'e-mails envoyés"),
    _rule(
        "envoi COROS", "POST",
        r"^/api/(integrations/coros/workouts/[^/]+/push|races/[^/]+/course/coros|routes/[^/]+/coros)$",
        60, HOUR, "Trop d'envois vers COROS",
    ),
    _rule(
        "envoi Intervals", "POST", r"^/api/training-sessions/[^/]+/intervals$",
        60, HOUR, "Trop d'envois vers Intervals.icu",
    ),
    _rule("détail COROS", "POST", r"^/api/activities/[^/]+/detail/fetch$", 60, HOUR, "Trop de détails demandés à COROS"),
    # Une archive Strava compte plusieurs milliers de sorties, envoyées une par une.
    _rule("import", "POST", r"^/api/activities/(import-fit|[^/]+/detail/upload)$", 5000, DAY, "Trop de fichiers importés"),
    _rule("adresse", "GET", r"^/api/routes/places$", 120, 10 * MINUTE, "Trop de recherches d'adresse"),
    _rule("tronçon", "GET", r"^/api/routes/leg$", 600, 10 * MINUTE, "Trop de tronçons calculés"),
    _rule("boucles", "POST", r"^/api/routes/suggestions$", 30, HOUR, "Trop de recherches de boucles"),
    _rule("pentes", "GET", r"^/api/climbs$", 40, HOUR, "Trop de recherches de pentes"),
    _rule("parcours pente", "POST", r"^/api/climbs/(route|workout|session/[^/]+/(warmup|apply))$", 120, HOUR, "Trop de parcours vers une pente"),
    _rule("code-barres", "GET", r"^/api/(nutrition|equipment)/barcode/[^/]+$", 60, 10 * MINUTE, "Trop de codes-barres cherchés"),
    _rule("facture", "POST", r"^/api/equipment/proofs$", 60, HOUR, "Trop de factures envoyées"),
    _rule("export", "POST", r"^/api/account/export$", 5, DAY, "Trop d'exports de tes données"),
    # Code PIN demandé : pas d'essais en rafale.
    _rule("suppression", "POST", r"^/api/account/delete$", 10, HOUR, "Trop d'essais de code PIN"),
    _rule("messages", "POST", r"^/api/feedback$", 20, DAY, "Trop de messages envoyés"),
    _rule("CoachIA", "POST", r"^/api/coach-ai/chat$", 120, HOUR, "Trop de messages à CoachIA"),
    # Filet général : une page ouvre une trentaine de requêtes ; 1 500 en 5 min
    # étaient atteintes en parcourant vite une cinquantaine de pages (audit du
    # 2026-12-26). 6 000 n'arrivent qu'avec un appareil qui boucle. La session,
    # l'installation et les conditions n'y sont pas comptées : bloquées,
    # l'application entière afficherait « Impossible de charger OpenCoach » au
    # lieu du simple message « Doucement ».
    _rule(
        "général", "GET POST PUT PATCH DELETE",
        r"^/api/(?!auth/session$|auth/setup-status$|account/terms$|health)", 6000, 5 * MINUTE, "Trop de requêtes",
    ),
)


@dataclass(frozen=True)
class Refusal:
    rule: Rule
    retry_after: int

    @property
    def message(self) -> str:
        return f"{self.rule.action} : réessaie dans {_readable_wait(self.retry_after)}."


def _readable_wait(seconds: int) -> str:
    if seconds < MINUTE:
        return f"{max(seconds, 1)} s"
    if seconds < HOUR:
        return f"{math.ceil(seconds / MINUTE)} min"
    hours, rest = divmod(math.ceil(seconds / MINUTE), 60)
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


class RateLimiter:
    def __init__(self, rules: tuple[Rule, ...] = RULES, clock=time.monotonic) -> None:
        self.rules = rules
        self.clock = clock
        self._hits: dict[tuple[str, str], deque[float]] = {}
        self._lock = threading.Lock()

    def check(self, account: str, method: str, path: str) -> Refusal | None:
        """Compte la requête ; rend un refus si une règle qui la concerne est dépassée.

        Une requête refusée n'est pas comptée : attendre suffit à repasser.
        """

        now = self.clock()
        matching = [rule for rule in self.rules if method in rule.methods and rule.pattern.search(path)]
        with self._lock:
            windows = []
            for rule in matching:
                hits = self._hits.setdefault((account, rule.name), deque())
                while hits and now - hits[0] >= rule.window_seconds:
                    hits.popleft()
                if len(hits) >= rule.limit:
                    return Refusal(rule, math.ceil(rule.window_seconds - (now - hits[0])))
                windows.append(hits)
            for hits in windows:
                hits.append(now)
        return None

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
