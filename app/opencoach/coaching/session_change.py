"""Changer une séance quand ça ne va pas.

Pas en forme : l'inverser avec une plus facile, ou l'annuler. Indisponible :
la déplacer sur un jour libre, ou l'annuler. Règles pures, sans base ni
réseau. Depuis la page d'une séance (``build_plan_options``), l'athlète organise
sa semaine : jours libres et inversions sont proposés, sans condition de forme.
Le coach ne réécrit jamais la séance : il liste les jours possibles,
en signale les défauts et en conseille un ; l'athlète choisit.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date, timedelta
from typing import Literal

from opencoach.planning.weekly.masters_spacing import HARD_GAP_DAYS
from opencoach.planning.stimulus.training import (
    StimulusLoadCategory,
    TrainingStimulus,
    stimulus_load_category,
)
from opencoach.coaching.session_load import MAJOR_CLASSES, SessionLoadClass, classify_session_load
from opencoach.models import TrainingSession
from opencoach.planning.athlete.availability import DayAvailability
from opencoach.planning.holidays import is_rest_holiday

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
    # Mode « plan » : qualité du placement (0 à 100) et séances déjà ce jour-là.
    score: int | None = None
    planned: tuple[TrainingSession, ...] = ()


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
    masters: bool = False,
) -> tuple[ChangeOption, ...]:
    """Jours possibles pour organiser la semaine, notés de 0 à 100.

    ``masters`` (50 ans et plus) : un jour à moins de 72 h d'une autre séance
    dure est signalé et moins bien noté, jamais retiré : l'athlète choisit.

    Un jour déjà pris peut être proposé deux fois : pour y ajouter la séance
    (un renforcement le jour d'un footing) et pour inverser les deux.
    """

    active = [
        item
        for item in sessions
        if item.id != session.id and item.type != "rest" and item.status != "skipped"
    ]
    by_date = {day.date: day for day in days}
    first, last = plan_window(session, today, sessions)
    source = by_date.get(session.date)
    options: list[ChangeOption] = []

    for day in sorted(days, key=lambda item: item.date):
        if not first <= day.date <= last or day.date == session.date:
            continue
        if day.date == today and (state.unavailable or state.unwell):
            continue
        if not _day_possible(session, day, race_dates):
            continue
        same_day = tuple(item for item in active if item.date == day.date)
        if _can_share_day(session, same_day):
            score, warnings = _score_day(session, day, active, distance=_gap(day.date, session.date), masters=masters)
            options.append(ChangeOption("move", day.date, None, warnings, score=score, planned=same_day))
        other = same_day[0] if len(same_day) == 1 else None
        # Une séance manquée ne s'inverse pas : l'autre passerait hier.
        if (
            other is None
            or source is None
            or session.date < today
            or other.status != "planned"
            or other.activity_id is not None
            or not _day_possible(other, source, race_dates)
            or not _can_share_day(other, tuple(item for item in active if item.date == source.date))
        ):
            continue
        options.append(_plan_exchange(session, day, other, source, active, masters=masters))

    if not options:
        return ()
    best = max(
        options,
        key=lambda item: (item.score, item.kind == "move", -_gap(item.date, session.date), -item.date.toordinal()),
    )
    return tuple(replace(item, recommended=item is best) for item in options)


def _gap(first: date, second: date) -> int:
    return abs((first - second).days)


def _day_possible(session: TrainingSession, day: DayAvailability, race_dates: frozenset[date]) -> bool:
    # Noël et le Nouvel An : jamais de séance, ni posée ni déplacée (demande de l'athlète).
    if not _allowed(session, day) or day.date in race_dates or is_rest_holiday(day.date):
        return False
    return not (is_major(session) and day.date + timedelta(days=1) in race_dates)


def _can_share_day(session: TrainingSession, same_day: tuple[TrainingSession, ...]) -> bool:
    """Une grosse séance reste seule : ni renforcement ni footing en plus."""

    moving = classify_session_load(session)
    if moving in MAJOR_CLASSES:
        return not same_day
    return not any(is_major(item) for item in same_day)


def _plan_exchange(
    session: TrainingSession,
    day: DayAvailability,
    other: TrainingSession,
    source: DayAvailability,
    active: list[TrainingSession],
    *,
    masters: bool = False,
) -> ChangeOption:
    """Les deux séances sont jugées à leur nouvelle place ; la moins bien
    placée donne la note."""

    rest = [item for item in active if item.id != other.id]
    distance = _gap(day.date, source.date)
    # Les deux jours ont déjà une séance : qu'ils soient habituels ne joue pas.
    score, warnings = _score_day(
        session, replace(day, preferred=True), [*rest, replace(other, date=source.date)], distance=distance,
        masters=masters,
    )
    other_score, other_warnings = _score_day(
        other, replace(source, preferred=True), [*rest, replace(session, date=day.date)], distance=distance,
        masters=masters,
    )
    warnings += tuple(f"{other.title} : {text[0].lower()}{text[1:]}" for text in other_warnings)
    return ChangeOption("exchange", day.date, other, warnings, score=min(score, other_score), planned=(other,))


LONG_RUN = "long_endurance"
# Écart minimal entre deux sorties longues sans avertissement.
LONG_RUN_SPACING_DAYS = 4


def _score_day(
    session: TrainingSession,
    day: DayAvailability,
    others: list[TrainingSession],
    *,
    distance: int,
    masters: bool = False,
) -> tuple[int, tuple[str, ...]]:
    """Note le placement d'une séance (règles d'OpenCoach, pas une probabilité)."""

    moving = classify_session_load(session)
    warnings: list[str] = []
    score = 82 - 4 * distance

    # Disponibilité.
    if day.preferred:
        score += 8
    else:
        score -= 4
        warnings.append("Pas un de tes jours habituels.")
    if day.status == "available_override":
        score += 6
    if day.status == "limited":
        score -= 12
    if day.requires_confirmation:
        score -= 3
    if day.max_duration_minutes is not None and session.duration_minutes > day.max_duration_minutes:
        score -= 30
        warnings.append(f"Tu n'as que {day.max_duration_minutes} min ce jour-là.")

    score -= _shared_day_cost(moving, [classify_session_load(item) for item in others if item.date == day.date])

    # Grosses séances voisines.
    major_days = {item.date for item in others if is_major(item)}
    before = day.date - timedelta(days=1) in major_days
    after = day.date + timedelta(days=1) in major_days
    if moving in MAJOR_CLASSES or moving == "strength":
        if before:
            warnings.append("Grosse séance la veille.")
        if after:
            warnings.append("Grosse séance le lendemain.")
    score -= _neighbour_cost(moving, before, after)

    # Deux sorties longues rapprochées : la seconde ne construit plus rien.
    if session.type == LONG_RUN:
        gaps = [
            abs((item.date - day.date).days)
            for item in others
            if item.type == LONG_RUN and item.date != day.date
        ]
        closest = min(gaps, default=None)
        if closest is not None and closest <= LONG_RUN_SPACING_DAYS:
            warnings.append(f"Autre sortie longue à {closest} jour{'s' if closest > 1 else ''} d'écart.")
            score -= 30 if closest <= 2 else 18

    # 50 ans et plus : 72 h entre deux séances dures (la veille et le lendemain
    # sont déjà signalés plus haut).
    if masters and _is_hard(session.type):
        close = any(
            abs((item.date - day.date).days) == HARD_GAP_DAYS - 1
            for item in others
            if _is_hard(item.type)
        )
        if close:
            warnings.append("Autre séance dure à 2 jours : après 50 ans, garde plutôt 72 h entre les deux.")
            score -= 15

    return max(1, min(100, score)), tuple(warnings)



def _is_hard(session_type: str) -> bool:
    """Séance dure : seuil, VMA, vitesse, côtes, descentes, allure de course."""

    try:
        stimulus = TrainingStimulus(session_type)
    except ValueError:
        return False
    return stimulus_load_category(stimulus) is StimulusLoadCategory.QUALITY


def _shared_day_cost(moving: SessionLoadClass, same_day: list[SessionLoadClass]) -> int:
    if not same_day:
        return -9
    if moving == "strength" and all(value == "easy" for value in same_day):
        return 12
    if moving == "easy" and all(value == "strength" for value in same_day):
        return 10
    return 22


def _neighbour_cost(moving: SessionLoadClass, before: bool, after: bool) -> int:
    if moving == "strength":
        # Le renforcement fatigue surtout la grosse séance du lendemain.
        if before and after:
            return 45
        return 38 if after else 20 if before else -7
    if moving in MAJOR_CLASSES:
        return 55 if before and after else 40 if before or after else 0
    if moving == "easy":
        return 5 if before or after else -5
    return 15 if before or after else 0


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
