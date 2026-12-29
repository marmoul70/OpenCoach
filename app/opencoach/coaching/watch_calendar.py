"""Ta montre et ton plan sont-ils d'accord ? Règles pures.

Compare le calendrier lu sur la montre aux séances qu'OpenCoach croit y avoir
envoyées, sur les jours à venir. Rien n'est corrigé ici : on dit seulement à
l'athlète ce qui ne va pas, et quoi faire.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.integrations.coros.schedule import ScheduledWorkout
from opencoach.training.session_execution.readable import readable_minutes

HORIZON_DAYS = 7
# Écart de durée signalé : 15 min et 15 % au moins (une estimation COROS n'est pas à la seconde).
DURATION_GAP_MINUTES = 15
DURATION_GAP_SHARE = 0.15

_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)


@dataclass(frozen=True)
class SentSession:
    """Séance du plan, telle qu'OpenCoach la connaît."""

    day: date
    title: str
    status: str
    minutes: int | None
    workout_id: str | None
    sync_status: str | None


@dataclass(frozen=True)
class WatchGap:
    kind: str  # wrong_day, missing, duration, cancelled, leftover
    text: str


def long_day(day: date) -> str:
    return f"{_DAYS[day.weekday()]} {day.day} {_MONTHS[day.month - 1]}"


def _same_name(a: str, b: str) -> bool:
    def norm(text: str) -> str:
        text = unicodedata.normalize("NFKD", text.casefold())
        return " ".join("".join(c for c in text if not unicodedata.combining(c)).split())

    return norm(a) == norm(b)


def compare(
    watch: list[ScheduledWorkout],
    sessions: list[SentSession],
    today: date,
    *,
    horizon_days: int = HORIZON_DAYS,
) -> list[WatchGap]:
    """Écarts entre la montre et le plan, du plus gênant au moins gênant."""

    last = today + timedelta(days=horizon_days)
    upcoming = [entry for entry in watch if today <= entry.day <= last]
    by_id = {entry.id_in_plan: entry for entry in upcoming}
    active = [
        session for session in sessions
        if session.status == "planned" and session.workout_id and today <= session.day <= last
    ]
    gaps: list[WatchGap] = []
    # Une séance faite (ou marquée non faite) reste la sienne sur la montre : jamais une « ancienne copie ».
    used: set[str] = {
        session.workout_id for session in sessions
        if session.workout_id and session.status not in {"planned", "skipped"}
    }
    for session in active:
        used.add(session.workout_id)
        entry = by_id.get(session.workout_id)
        if entry is None:
            # Seule une séance qu'OpenCoach croit bien envoyée doit y être.
            if session.sync_status == "synced":
                gaps.append(WatchGap(
                    "missing",
                    f"« {session.title} » du {long_day(session.day)} n'est plus sur ta montre : "
                    "renvoie-la depuis la séance (« Envoyer sur ta montre »).",
                ))
            continue
        if entry.day != session.day:
            gaps.append(WatchGap(
                "wrong_day",
                f"« {session.title} » est prévue le {long_day(session.day)}, mais ta montre l'a le "
                f"{long_day(entry.day)} : déplace-la dans l'application COROS.",
            ))
            continue
        if session.minutes and entry.estimated_seconds:
            watch_minutes = entry.estimated_seconds / 60
            gap = abs(watch_minutes - session.minutes)
            if gap >= DURATION_GAP_MINUTES and gap >= DURATION_GAP_SHARE * session.minutes:
                gaps.append(WatchGap(
                    "duration",
                    f"« {session.title} » du {long_day(session.day)} : {readable_minutes(session.minutes)} "
                    f"prévues, {readable_minutes(watch_minutes)} sur ta montre. Touche « Mettre à jour "
                    "sur ta montre » sur la séance.",
                ))
    cancelled = {
        session.workout_id: session for session in sessions
        if session.status == "skipped" and session.workout_id and session.workout_id not in used
    }
    for entry in upcoming:
        if entry.id_in_plan in used:
            continue
        if entry.id_in_plan in cancelled:
            gaps.append(WatchGap(
                "cancelled",
                f"« {entry.name} » du {long_day(entry.day)} est annulée, mais encore sur ta montre : "
                "supprime-la dans l'application COROS.",
            ))
            continue
        # Même nom, même jour, séance pas encore notée comme envoyée : envoi en cours, pas une copie.
        if any(
            session.day == entry.day and not session.workout_id and _same_name(entry.name, session.title)
            for session in sessions
        ):
            continue
        # Une ancienne copie : même nom qu'une séance du plan, mais pas la séance envoyée.
        if any(_same_name(entry.name, session.title) for session in sessions):
            gaps.append(WatchGap(
                "leftover",
                f"Ta montre a encore « {entry.name} » le {long_day(entry.day)}, qui n'est plus au plan ce "
                "jour-là : supprime cette ancienne copie dans l'application COROS.",
            ))
    order = {"wrong_day": 0, "cancelled": 1, "leftover": 2, "missing": 3, "duration": 4}
    return sorted(gaps, key=lambda gap: order[gap.kind])
