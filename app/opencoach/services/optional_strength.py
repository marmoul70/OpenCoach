"""Renfo en option : lecture de la semaine (règles dans coaching/optional_strength.py)."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.constraint_impact import blocked_training_dates
from opencoach.coaching.optional_strength import OptionalStrength, WeekSession, suggest_optional_strength
from opencoach.database.models import AthleteConstraint, Race, TrainingSession
from opencoach.database.models.daily_checkin import DailyCheckIn

# Malade ou gêne forte aujourd'hui : rien de proposé pour aujourd'hui.
_PAINFUL_RATING = 3


def load_optional_strength(db: Session, athlete_profile_id: UUID, *, today: date) -> OptionalStrength | None:
    monday = today - timedelta(days=today.weekday())
    first, last = monday, monday + timedelta(days=7)
    sessions = [
        WeekSession(day=day, type=session_type, programme=planning_key is not None)
        for day, session_type, planning_key in db.execute(
            select(TrainingSession.date, TrainingSession.type, TrainingSession.planning_key).where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.date.between(first, last),
                TrainingSession.status != "skipped",
            )
        )
    ]
    constraints = tuple(db.scalars(select(AthleteConstraint).where(
        AthleteConstraint.athlete_profile_id == athlete_profile_id,
        AthleteConstraint.start_date <= last,
        AthleteConstraint.end_date >= monday,
    )))
    blocked = set(blocked_training_dates(constraints, monday))
    checkin = db.scalar(select(DailyCheckIn).where(
        DailyCheckIn.athlete_profile_id == athlete_profile_id, DailyCheckIn.date == today,
    ))
    if checkin is not None and (checkin.illness or checkin.pain_wellness_rating <= _PAINFUL_RATING):
        blocked.add(today)
    races = db.scalars(select(Race.date).where(
        Race.athlete_profile_id == athlete_profile_id, Race.date.between(first, last),
        Race.status != "dns",
    )).all()
    return suggest_optional_strength(monday=monday, today=today, sessions=sessions, race_dates=races, blocked=blocked)
