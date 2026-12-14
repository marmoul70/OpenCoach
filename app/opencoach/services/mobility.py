"""Souplesse de la semaine : propositions, séances faites."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.constraint_impact import blocked_training_dates
from opencoach.coaching.mobility import MobilitySuggestion, mobility_routine, suggest_mobility
from opencoach.database.models import (
    AthleteConstraint,
    MobilityLog,
    Race,
    TrainingSession,
)
from opencoach.database.models.daily_checkin import DailyCheckIn
from opencoach.services.session_preferences import preference_map

# Même seuil que la page Ressenti : en dessous, on ne tire pas dessus.
_PAINFUL_RATING = 3


@dataclass(frozen=True, slots=True)
class MobilityWeek:
    suggestions: tuple[MobilitySuggestion, ...]
    done: dict[date, str]


def load_mobility_week(
    db: Session, athlete_profile_id: UUID, *, week_start: date, today: date | None = None
) -> MobilityWeek:
    today = today or date.today()
    monday = week_start - timedelta(days=week_start.weekday())
    first, last = monday - timedelta(days=2), monday + timedelta(days=7)

    sessions: dict[date, list[str]] = {}
    for day, session_type in db.execute(
        select(TrainingSession.date, TrainingSession.type).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date.between(first, last),
            TrainingSession.status != "skipped",
        )
    ):
        sessions.setdefault(day, []).append(session_type)
    logs = {
        day: routine
        for day, routine in db.execute(
            select(MobilityLog.date, MobilityLog.routine).where(
                MobilityLog.athlete_profile_id == athlete_profile_id,
                MobilityLog.date.between(first, last),
            )
        )
    }
    constraints = tuple(
        db.scalars(
            select(AthleteConstraint).where(
                AthleteConstraint.athlete_profile_id == athlete_profile_id,
                AthleteConstraint.start_date <= last,
                AthleteConstraint.end_date >= monday,
            )
        )
    )
    blocked = set(blocked_training_dates(constraints, monday))
    checkin = db.scalar(
        select(DailyCheckIn).where(
            DailyCheckIn.athlete_profile_id == athlete_profile_id, DailyCheckIn.date == today
        )
    )
    if checkin is not None and (
        checkin.illness or checkin.pain_wellness_rating <= _PAINFUL_RATING
    ):
        blocked.add(today)

    # Pas de programme cette semaine-là : pas de proposition non plus.
    planned = any(monday <= day < last for day in sessions)
    return MobilityWeek(
        suggestions=suggest_mobility(
            monday=monday,
            today=today,
            session_types=sessions,
            race_dates=db.scalars(
                select(Race.date).where(
                    Race.athlete_profile_id == athlete_profile_id,
                    Race.date.between(first, last),
                )
            ).all(),
            blocked=blocked,
            done=logs,
            preferences=preference_map(db, athlete_profile_id),
        )
        if planned
        else (),
        done={day: key for day, key in logs.items() if monday <= day < last},
    )


def record_mobility(
    db: Session, athlete_profile_id: UUID, *, routine: str, today: date | None = None
) -> None:
    """Note la séance du jour ; une seule par jour, la dernière faite."""

    if mobility_routine(routine) is None:
        raise ValueError("Séance de souplesse inconnue.")
    day = today or date.today()
    log = db.scalar(
        select(MobilityLog).where(
            MobilityLog.athlete_profile_id == athlete_profile_id, MobilityLog.date == day
        )
    )
    if log is None:
        db.add(MobilityLog(athlete_profile_id=athlete_profile_id, date=day, routine=routine))
    else:
        log.routine = routine
    db.commit()
