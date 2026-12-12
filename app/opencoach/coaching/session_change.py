"""Changer une séance quand ça ne va pas.

Pas en forme : l'inverser avec une plus facile, ou l'annuler. Indisponible :
la déplacer sur un jour libre, ou l'annuler. Règles pures, sans base ni
réseau. Le coach ne réécrit jamais la séance : il liste les jours possibles,
en signale les défauts et en conseille un ; l'athlète choisit.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from opencoach.coaching.manual_session_move import MAJOR_CLASSES, classify_session_load
from opencoach.models import TrainingSession
from opencoach.planning.athlete.availability import DayAvailability

# Jours proposés au plus loin, quand la semaine suivante est déjà planifiée.
HORIZON_DAYS = 6

ChangeKind = Literal["move", "exchange"]


@dataclass(frozen=True, slots=True)
class DayState:
    """État du jour déclaré au check-in."""

    unwell: bool = False  # malade, ou douleur forte
    unavailable: bool = False


@dataclass(frozen=True, slots=True)
class ChangeOption:
    kind: ChangeKind
    date: date
    other: TrainingSession | None
    warnings: tuple[str, ...]
    recommended: bool = False


def is_major(session: TrainingSession) -> bool:
    return classify_session_load(session) in MAJOR_CLASSES


def last_candidate_day(today: date, sessions: list[TrainingSession]) -> date:
    """Fin de semaine, ou plus loin si la semaine suivante est déjà planifiée.

    Dans une semaine pas encore construite, tous les jours paraissent
    libres : la séance déplacée tomberait sur une future séance.
    """

    sunday = today + timedelta(days=6 - today.weekday())
    if any(session.date > sunday for session in sessions):
        return max(sunday, today + timedelta(days=HORIZON_DAYS))
    return sunday


def build_change_options(
    *,
    session: TrainingSession,
    sessions: list[TrainingSession],
    days: tuple[DayAvailability, ...],
    race_dates: frozenset[date],
    today: date,
    state: DayState,
) -> tuple[ChangeOption, ...]:
    """Séances plus faciles à faire à la place, ou jours libres si indisponible."""

    active = [
        item
        for item in sessions
        if item.id != session.id and item.type != "rest" and item.status != "skipped"
    ]
    last_day = last_candidate_day(today, sessions)
    major = is_major(session)
    ranked: list[tuple[int, ChangeOption]] = []

    for day in sorted(days, key=lambda item: item.date):
        if not today < day.date <= last_day or day.date == session.date:
            continue
        if not _allowed(session, day) or day.date in race_dates:
            continue
        if major and day.date + timedelta(days=1) in race_dates:
            continue

        same_day = [item for item in active if item.date == day.date]
        warnings, cost = _placement(session, day, active, major, today, state)
        if not same_day:
            if not state.unavailable:
                continue
            ranked.append((cost, ChangeOption("move", day.date, None, warnings)))
            continue
        # Inverser n'a de sens que pour faire plus léger à la place ; un
        # jour déjà entamé ou chargé de deux séances n'est pas proposé.
        if state.unavailable or len(same_day) > 1:
            continue
        other = same_day[0]
        if not _exchangeable(session, other, major):
            continue
        if state.unwell:
            warnings = (*warnings, "Seulement si tu te sens capable de faire cette séance aujourd'hui.")
        ranked.append((cost, ChangeOption("exchange", day.date, other, warnings)))

    if not ranked:
        return ()
    # Malade ou douleur forte : s'entraîner n'est pas conseillé, même plus facile.
    best = (
        None
        if state.unwell and not state.unavailable
        else min(range(len(ranked)), key=lambda index: (ranked[index][0], ranked[index][1].date))
    )
    return tuple(
        ChangeOption(option.kind, option.date, option.other, option.warnings, index == best)
        for index, (_, option) in enumerate(ranked)
    )


def _allowed(session: TrainingSession, day: DayAvailability) -> bool:
    if not day.training_allowed:
        return False
    running = "run" in session.sport_type.strip().lower()
    return day.running_allowed if running else day.cross_training_allowed


def _exchangeable(session: TrainingSession, other: TrainingSession, major: bool) -> bool:
    if other.status != "planned" or other.activity_id is not None or is_major(other):
        return False
    return major or other.duration_minutes < session.duration_minutes


def _placement(
    session: TrainingSession,
    day: DayAvailability,
    active: list[TrainingSession],
    major: bool,
    today: date,
    state: DayState,
) -> tuple[tuple[str, ...], int]:
    """Défauts du jour visé et coût associé (le plus faible est conseillé)."""

    warnings: list[str] = []
    cost = (day.date - today).days
    if major:
        if any(item.date == day.date - timedelta(days=1) and is_major(item) for item in active):
            warnings.append("Grosse séance la veille.")
            cost += 10
        if any(item.date == day.date + timedelta(days=1) and is_major(item) for item in active):
            warnings.append("Grosse séance le lendemain.")
            cost += 10
        if state.unwell and day.date == today + timedelta(days=1):
            warnings.append("Demain, c'est tôt si ça ne va pas mieux.")
            cost += 5
    if day.max_duration_minutes is not None and session.duration_minutes > day.max_duration_minutes:
        warnings.append(f"Tu n'as que {day.max_duration_minutes} min ce jour-là.")
        cost += 8
    if not day.preferred:
        warnings.append("Pas un de tes jours habituels.")
        cost += 3
    return tuple(warnings), cost
