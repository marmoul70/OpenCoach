"""Objectif d'entraînement quand aucune course principale n'est prévue.

Règles pures. Une vraie course principale passe toujours devant : l'objectif
ne sert qu'au mode entretien du moteur. Chaque objectif est un bloc de durée
fixe (sauf « Garder la forme ») ; à la fin, OpenCoach propose la suite, il ne
la lance jamais tout seul. Un changement vaut à partir de la semaine suivante
(la semaine en cours ne bouge pas) ; le tout premier choix vaut tout de suite.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

MAINTAIN = "maintain"
SPEED = "speed"
FITNESS = "fitness"
RESTART = "restart"
ZERO = "zero"
RACE_5K = "race_5k"
RACE_10K = "race_10k"


@dataclass(frozen=True, slots=True)
class GoalInfo:
    key: str
    label: str
    summary: str
    # Durée du bloc en semaines ; None = sans fin.
    weeks: int | None
    # Objectif proposé à la fin du bloc.
    next_goal: str | None
    # Déjà pris en charge par le moteur.
    available: bool


GOALS: dict[str, GoalInfo] = {
    info.key: info
    for info in (
        GoalInfo(MAINTAIN, "Garder la forme", "Courir régulièrement, une séance de qualité par semaine.", None, None, True),
        GoalInfo(SPEED, "Gagner en vitesse", "Deux séances de qualité par semaine (VMA et seuil), pendant 8 semaines.", 8, MAINTAIN, True),
        GoalInfo(FITNESS, "Remise en forme", "Endurance facile et renfo, une progression douce.", 8, MAINTAIN, False),
        GoalInfo(RESTART, "Reprendre le sport", "Des sorties courtes et faciles pour revenir en douceur.", 6, FITNESS, False),
        GoalInfo(ZERO, "Partir de zéro", "Alternance marche-course jusqu’à 30 minutes de course.", 8, RACE_5K, False),
        GoalInfo(RACE_5K, "Préparer un 5 km", "Huit semaines de préparation, un chrono en solo à la fin.", 8, RACE_10K, True),
        GoalInfo(RACE_10K, "Préparer un 10 km", "Dix semaines de préparation, un chrono en solo à la fin.", 10, SPEED, True),
    )
}


def monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


def start_of_new_goal(today: date, had_goal: bool) -> date:
    """Lundi où un objectif choisi aujourd'hui commence."""

    this_week = monday(today)
    return this_week if not had_goal else this_week + timedelta(days=7)


def goal_for_week(
    goal: str | None,
    previous: str | None,
    started_on: date | None,
    week_start: date,
) -> str | None:
    """Objectif qui s'applique à la semaine qui commence ``week_start``."""

    if goal is None:
        return None
    if started_on is not None and monday(week_start) < started_on:
        return previous
    return goal


@dataclass(frozen=True, slots=True)
class GoalProgress:
    week: int
    weeks: int | None
    finished: bool


def progress(goal: str, started_on: date, today: date) -> GoalProgress | None:
    """Semaine du bloc en cours (1 = la première), ou None s'il n'a pas commencé."""

    info = GOALS.get(goal)
    if info is None or monday(today) < started_on:
        return None
    week = (monday(today) - started_on).days // 7 + 1
    finished = info.weeks is not None and week > info.weeks
    return GoalProgress(week=min(week, info.weeks) if info.weeks and finished else week, weeks=info.weeks, finished=finished)


# --- Préparer un 5 km / 10 km : un chrono en solo, préparé comme une course ---

# Rôle de la course principale créée pour l'objectif (la vraie course prime).
TIME_TRIAL_ROLE = "time_trial"
RACE_GOAL_DISTANCES: dict[str, float] = {RACE_5K: 5.0, RACE_10K: 10.0}
# Bornes de la date choisie par l'athlète.
TIME_TRIAL_MIN_DAYS = 21
TIME_TRIAL_MAX_DAYS = 26 * 7


def is_race_goal(goal: str | None) -> bool:
    return goal in RACE_GOAL_DISTANCES


def time_trial_date(start_monday: date, weeks: int) -> date:
    """Dimanche de la dernière semaine du bloc."""

    return start_monday + timedelta(days=weeks * 7 - 1)


def time_trial_name(goal: str) -> str:
    return f"Chrono {RACE_GOAL_DISTANCES[goal]:g} km"


def valid_time_trial_date(day: date, today: date) -> bool:
    return TIME_TRIAL_MIN_DAYS <= (day - today).days <= TIME_TRIAL_MAX_DAYS


def race_goal_progress(started_on: date, race_date: date, done: bool, today: date) -> GoalProgress:
    """Semaines jusqu'au chrono (sa date peut avoir été déplacée)."""

    weeks = max(1, (monday(race_date) - started_on).days // 7 + 1)
    week = max(1, (monday(today) - started_on).days // 7 + 1)
    finished = done or today > race_date
    return GoalProgress(week=min(week, weeks), weeks=weeks, finished=finished)
