"""Changer une séance quand ça ne va pas.

Pas en forme : l'inverser avec une plus facile, ou l'annuler. Indisponible :
la déplacer sur un jour libre, ou l'annuler. Règles pures, sans base ni
réseau. Depuis la page d'une séance (``build_plan_options``), l'athlète organise
sa semaine : jours libres et inversions sont proposés, sans condition de forme.
Le coach ne réécrit jamais la séance : il liste les jours possibles,
en signale les défauts et en conseille un ; l'athlète choisit.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from opencoach.coaching.session_load import MAJOR_CLASSES, classify_session_load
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


def plan_window(session: TrainingSession, today: date, sessions: list[TrainingSession]) -> tuple[date, date]:
    """Jours visés pour organiser la semaine : celle de la séance.

    Dans la semaine en cours, on va plus loin si la suivante est planifiée.
    """

    monday = session.date - timedelta(days=session.date.weekday())
    if monday <= today:
        return today, last_candidate_day(today, sessions)
    return monday, monday + timedelta(days=6)


def build_plan_options(
    *,
    session: TrainingSession,
    sessions: list[TrainingSession],
    days: tuple[DayAvailability, ...],
    race_dates: frozenset[date],
    today: date,
    state: DayState,
) -> tuple[ChangeOption, ...]:
    """Tous les jours possibles pour organiser la semaine, défauts signalés."""

    active = [
        item
        for item in sessions
        if item.id != session.id and item.type != "rest" and item.status != "skipped"
    ]
    by_date = {day.date: day for day in days}
    first, last = plan_window(session, today, sessions)
    ranked: list[tuple[int, ChangeOption]] = []

    for day in sorted(days, key=lambda item: item.date):
        if not first <= day.date <= last or day.date == session.date:
            continue
        if day.date == today and (state.unavailable or state.unwell):
            continue
        if not _day_possible(session, day, race_dates):
            continue
        same_day = [item for item in active if item.date == day.date]
        distance = abs((day.date - session.date).days)
        if not same_day:
            ranked.append((distance, _plan_move(session, day, active)))
            continue
        other = same_day[0]
        source = by_date.get(session.date)
        # Une séance manquée ne s'inverse pas : l'autre passerait hier.
        if (
            len(same_day) > 1
            or session.date < today
            or source is None
            or other.status != "planned"
            or other.activity_id is not None
            or not _day_possible(other, source, race_dates)
        ):
            continue
        ranked.append((distance + 1, _plan_exchange(session, day, other, source, active)))

    if not ranked:
        return ()
    best = min(
        range(len(ranked)),
        key=lambda index: (10 * len(ranked[index][1].warnings) + ranked[index][0], ranked[index][1].date),
    )
    return tuple(
        ChangeOption(option.kind, option.date, option.other, option.warnings, index == best)
        for index, (_, option) in enumerate(ranked)
    )


def _day_possible(session: TrainingSession, day: DayAvailability, race_dates: frozenset[date]) -> bool:
    if not _allowed(session, day) or day.date in race_dates:
        return False
    return not (is_major(session) and day.date + timedelta(days=1) in race_dates)


def _plan_move(session: TrainingSession, day: DayAvailability, active: list[TrainingSession]) -> ChangeOption:
    return ChangeOption("move", day.date, None, _move_warnings(session, day, active))


def _move_warnings(
    session: TrainingSession, day: DayAvailability, active: list[TrainingSession]
) -> tuple[str, ...]:
    warnings = _day_warnings(session, day, _major_days(active))
    # Sans objet pour une inversion : les deux jours ont déjà une séance.
    return warnings if day.preferred else (*warnings, "Pas un de tes jours habituels.")


def _plan_exchange(
    session: TrainingSession,
    day: DayAvailability,
    other: TrainingSession,
    source: DayAvailability,
    active: list[TrainingSession],
) -> ChangeOption:
    """Les deux séances sont jugées à leur nouvelle place."""

    rest = _major_days([item for item in active if item.id != other.id])
    with_other = rest | ({source.date} if is_major(other) else set())
    with_session = rest | ({day.date} if is_major(session) else set())
    warnings = _day_warnings(session, day, with_other) + tuple(
        f"{other.title} : {warning[0].lower()}{warning[1:]}"
        for warning in _day_warnings(other, source, with_session)
    )
    return ChangeOption("exchange", day.date, other, warnings)


def _major_days(sessions: list[TrainingSession]) -> set[date]:
    return {item.date for item in sessions if is_major(item)}


def _day_warnings(session: TrainingSession, day: DayAvailability, major_days: set[date]) -> tuple[str, ...]:
    warnings: list[str] = []
    if is_major(session):
        if day.date - timedelta(days=1) in major_days:
            warnings.append("Grosse séance la veille.")
        if day.date + timedelta(days=1) in major_days:
            warnings.append("Grosse séance le lendemain.")
    if day.max_duration_minutes is not None and session.duration_minutes > day.max_duration_minutes:
        warnings.append(f"Tu n'as que {day.max_duration_minutes} min ce jour-là.")
    return tuple(warnings)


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
