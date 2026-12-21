"""Où en est l'athlète dans son cycle charge / récupération.

Le programme est recalculé chaque dimanche. Pour que la semaine allégée
arrive vraiment au bout de trois semaines de charge, il faut compter les
semaines déjà faites : elles sont lues ici dans les programmes enregistrés
et dans l'entraînement réel.

Règles pures, sans base ni réseau.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from opencoach.planning.history.metrics import (
    TrainingHistoryMetrics,
    WeeklyTrainingAverages,
)

# Semaine réalisée à moins de 60 % de l'habitude : elle a servi de repos,
# qu'elle ait été prévue ou non.
LIGHT_WEEK_SHARE = 0.60
# Semaines de charge retenues pour la charge habituelle.
REFERENCE_WEEKS = 4
# Sans historique suffisant, on démarre à 40 % du volume déclaré.
STARTING_VOLUME_SHARE = 0.40
# Charge d'une minute facile quand aucune sortie ne permet de la mesurer.
DEFAULT_LOAD_PER_MINUTE = 0.45

_LOADING = "loading"


@dataclass(frozen=True, slots=True)
class PastWeek:
    """Semaine passée : ce qui était prévu et ce qui a été fait."""

    week_start: date
    # ``None`` : aucun programme cette semaine-là.
    week_type: str | None
    load: float
    minutes: float
    # Faux pour la semaine en cours : sa charge n'est pas encore connue.
    complete: bool = True

    @property
    def planned_light(self) -> bool:
        return self.week_type is not None and self.week_type != _LOADING


def usual_weekly_load(weeks: tuple[PastWeek, ...]) -> float:
    """Charge moyenne des dernières semaines terminées, hors semaines allégées."""

    loading = [
        week.load for week in _recent_first(weeks)
        if week.complete and not week.planned_light
    ][:REFERENCE_WEEKS]
    return sum(loading) / len(loading) if loading else 0.0


def count_loading_weeks(weeks: tuple[PastWeek, ...]) -> int:
    """Semaines de charge enchaînées depuis la dernière semaine légère."""

    usual = usual_weekly_load(weeks)
    count = 0
    for week in _recent_first(weeks):
        if week.planned_light:
            break
        if week.complete and (
            usual <= 0 or week.load < usual * LIGHT_WEEK_SHARE
        ):
            break
        count += 1
    return count


# Une course dans les trois semaines (semaine en cours, suivante ou celle
# d'après) : la semaine d'avant-course et la course servent de décharge,
# comme chez un coach. Pas de semaine allégée en plus juste avant.
RACE_UNLOADS_WITHIN_DAYS = 20


def loading_weeks_before_race(
    count: int,
    week_start: date,
    race_dates: tuple[date, ...],
) -> int:
    """Remet le cycle à zéro quand une course arrive dans les trois semaines."""

    if any(
        0 <= (race_date - week_start).days <= RACE_UNLOADS_WITHIN_DAYS
        for race_date in race_dates
    ):
        return 0
    return count


def reference_without_light_weeks(
    metrics: TrainingHistoryMetrics,
    weeks: tuple[PastWeek, ...],
) -> TrainingHistoryMetrics:
    """Écarte les semaines allégées et de course de la charge de référence.

    Une semaine de récupération crée un creux voulu : elle ne doit pas faire
    baisser la charge des semaines suivantes.
    """

    reference = metrics.adaptive_weekly_reference
    if reference is None or metrics.adaptive_window_days < 28:
        return metrics
    complete = [week for week in _recent_first(weeks) if week.complete]
    if not any(week.planned_light for week in complete[:REFERENCE_WEEKS]):
        return metrics
    loading = [week for week in complete if not week.planned_light][
        :REFERENCE_WEEKS
    ]
    if len(loading) < 2:
        return metrics
    return replace(
        metrics,
        adaptive_weekly_reference=replace(
            reference,
            training_load=round(
                sum(week.load for week in loading) / len(loading), 2
            ),
            duration_minutes=round(
                sum(week.minutes for week in loading) / len(loading), 2
            ),
        ),
    )


def with_starting_reference(
    metrics: TrainingHistoryMetrics,
    declared_weekly_minutes: float | None,
) -> TrainingHistoryMetrics:
    """Donne un point de départ à un athlète sans historique récent.

    Sans lui, la charge de référence vaut zéro et le moteur croit devoir
    suspendre l'entraînement : un nouveau compte n'aurait jamais de séance.
    """

    reference = metrics.adaptive_weekly_reference
    if reference is None or not declared_weekly_minutes:
        return metrics
    floor_minutes = declared_weekly_minutes * STARTING_VOLUME_SHARE
    if reference.duration_minutes >= floor_minutes and reference.training_load > 0:
        return metrics
    rate = (
        reference.training_load / reference.duration_minutes
        if reference.duration_minutes > 0 and reference.training_load > 0
        else DEFAULT_LOAD_PER_MINUTE
    )
    minutes = max(reference.duration_minutes, floor_minutes)
    return replace(
        metrics,
        adaptive_weekly_reference=WeeklyTrainingAverages(
            weeks=reference.weeks,
            sessions=reference.sessions,
            duration_minutes=round(minutes, 2),
            distance_km=reference.distance_km,
            elevation_gain_m=reference.elevation_gain_m,
            training_load=round(minutes * rate, 2),
        ),
    )


def _recent_first(weeks: tuple[PastWeek, ...]) -> list[PastWeek]:
    return sorted(weeks, key=lambda week: week.week_start, reverse=True)
