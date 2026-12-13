"""Volume d'une semaine et temps disponible de l'athlète.

Le volume déclaré dans le profil est une moyenne, pas une limite : pour
progresser, certaines semaines le dépassent. Le coach n'a rien à faire
valider ; c'est l'athlète qui dit quand le temps manque, et la semaine est
alors refaite avec le temps disponible.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Iterable

from opencoach.models import TrainingSession, WeeklyTrainingPlan


# Tolérance avant de signaler un dépassement (10 %).
VOLUME_OVERRUN_TOLERANCE = 1.10

_COUNTED_STATUSES = frozenset({"planned", "completed"})


@dataclass(frozen=True, slots=True)
class WeeklyVolumeStatus:
    """Volume prévu d'une semaine comparé au volume déclaré."""

    week_start: date
    week_end: date
    declared_minutes: int | None
    planned_minutes: int
    long_run_minutes: int | None
    overrun_minutes: int
    overrun: bool
    decision: str | None
    # Temps déjà passé cette semaine (séances faites).
    done_minutes: int = 0
    has_plan: bool = False


def build_weekly_volume_status(
    *,
    week_start: date,
    declared_minutes: float | None,
    sessions: Iterable[TrainingSession],
    plan: WeeklyTrainingPlan | None,
) -> WeeklyVolumeStatus:
    """Compare le volume planifié de la semaine au volume déclaré."""

    week_start = week_start - timedelta(days=week_start.weekday())
    counted = [
        session
        for session in sessions
        if session.status in _COUNTED_STATUSES
        and session.type != "race"
    ]
    planned = sum(session.duration_minutes or 0 for session in counted)
    long_runs = [
        session.duration_minutes
        for session in counted
        if session.type == "long_endurance"
    ]
    declared = (
        int(round(declared_minutes))
        if declared_minutes is not None and declared_minutes > 0
        else None
    )
    overrun = (
        declared is not None
        and planned > declared * VOLUME_OVERRUN_TOLERANCE
    )
    decision = plan.volume_decision if plan is not None else None

    return WeeklyVolumeStatus(
        week_start=week_start,
        week_end=week_start + timedelta(days=6),
        declared_minutes=declared,
        planned_minutes=int(planned),
        long_run_minutes=max(long_runs) if long_runs else None,
        overrun_minutes=(
            int(planned - declared) if overrun and declared is not None else 0
        ),
        overrun=overrun,
        decision=decision,
        has_plan=plan is not None,
        done_minutes=sum(
            session.duration_minutes or 0
            for session in counted
            if session.status == "completed"
        ),
    )


def format_big_week_message(status: WeeklyVolumeStatus) -> str | None:
    """Annonce courte d'une grosse semaine, sans rien demander."""

    if not status.overrun or status.decision == "reduced":
        return None
    return (
        f"Grosse semaine : {_format(status.planned_minutes)} prévues. "
        "Si tu n'as pas le temps de tout faire, dis-le dans le Plan."
    )


def _format(minutes: int) -> str:
    hours, rest = divmod(int(minutes), 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"
