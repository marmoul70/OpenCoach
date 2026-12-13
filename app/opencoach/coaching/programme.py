"""Quand OpenCoach peut-il créer un programme, et sinon que dire ?

Règles pures partagées par le dimanche soir, la restauration d'une
sauvegarde et le bouton « Créer mon programme ».
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date, timedelta

from opencoach.coaching.weekly_adaptation import (
    WeeklyAdaptationDecision,
    build_weekly_adaptation_decision,
)
from opencoach.coaching.weekly_debrief import (
    WeeklyAdaptationDirection,
    WeeklyDebrief,
    WeeklyDebriefVerdict,
)


@dataclass(frozen=True, slots=True)
class IdleHistory:
    """Activité récente d'un compte dont la semaine n'a aucune séance faite."""

    next_week_planned: bool
    # Activité ou séance faite dans les 28 derniers jours.
    recently_active: bool
    # Un programme existait cette semaine, et trois semaines plus tôt.
    planned_this_week: bool
    planned_three_weeks_ago: bool
    # Arrêt déclaré (blessure, maladie) qui se termine : ce n'est pas un
    # compte abandonné, le programme doit être prêt pour la reprise.
    returning_from_stop: bool = False


def missing_profile_settings(training) -> tuple[str, ...]:
    """Réglages du profil sans lesquels aucune semaine ne peut être construite."""

    missing = []
    days = training.available_days or []
    if not days or any(
        not isinstance(day, int) or not 0 <= day <= 6 for day in days
    ):
        missing.append("tes jours d'entraînement")
    sessions = training.weekly_sessions
    if sessions is None or not 1 <= sessions <= 7:
        missing.append("ton nombre de séances par semaine")
    return tuple(missing)


def reason_not_to_plan(history: IdleHistory) -> str | None:
    """Motif pour ne pas créer la semaine suivante d'office, sinon ``None``.

    Une semaine sans séance ne doit pas laisser l'athlète sans programme.
    Un compte abandonné, lui, ne doit pas en recevoir un chaque dimanche :
    le bouton « Créer mon programme » le relance quand l'athlète revient.
    """

    if history.next_week_planned:
        return "Le programme de la semaine suivante existe déjà."
    if history.recently_active or history.returning_from_stop:
        return None
    if not history.planned_this_week:
        return "Aucun programme en cours et aucune activité récente."
    if history.planned_three_weeks_ago:
        return "Aucune activité depuis quatre semaines de programme."
    return None


def restart_decision() -> WeeklyAdaptationDecision:
    """Adaptation après une semaine sans aucun entraînement."""

    decision = build_weekly_adaptation_decision(
        WeeklyDebrief(
            week_start=None,
            week_end=None,
            verdict=WeeklyDebriefVerdict.INSUFFICIENT,
            adaptation_direction=WeeklyAdaptationDirection.REDUCE,
            overall_score=None,
            adherence_score=None,
            duration_score=None,
            load_score=None,
            key_sessions_score=None,
            intensity_score=None,
            completion_ratio=None,
            duration_ratio=None,
            load_ratio=None,
            headline="",
            analysis="",
            strengths=(),
            warnings=(),
        )
    )
    return replace(
        decision,
        reason=(
            "Semaine sans entraînement : on reprend un peu plus léger, "
            "sans rattraper ce qui a été manqué."
        ),
    )


# En dessous, la semaine en cours est trop entamée : on prépare la suivante.
_MIN_REMAINING_TRAINING_DAYS = 2


def week_to_create(today: date, available_days: list[int]) -> date:
    """Lundi de la semaine à créer quand l'athlète demande un programme."""

    monday = today - timedelta(days=today.weekday())
    remaining = sum(1 for day in set(available_days) if day >= today.weekday())
    if remaining >= min(_MIN_REMAINING_TRAINING_DAYS, len(set(available_days))):
        return monday
    return monday + timedelta(days=7)
