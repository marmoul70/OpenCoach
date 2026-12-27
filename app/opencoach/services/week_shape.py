"""Faits d'une semaine pour « Comment j'ai construit ta semaine » (règles dans coaching/week_shape.py)."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.constraint_impact import PHYSIOLOGICAL_CONSTRAINT_TYPES
from opencoach.coaching.week_shape import LostDay, PlannedSession, week_shape_note
from opencoach.database.models import AthleteConstraint, AthleteProfile, TrainingSession, WeeklyTrainingPlan
from opencoach.planning.holidays import is_rest_holiday


def load_week_shape_note(db: Session, athlete_profile_id: UUID, week_start: date) -> str | None:
    monday = week_start - timedelta(days=week_start.weekday())
    sunday = monday + timedelta(days=6)
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return None
    plan = db.scalar(select(WeeklyTrainingPlan).where(
        WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id,
        WeeklyTrainingPlan.week_start == monday,
    ))
    if plan is None:
        return None
    sessions = tuple(
        PlannedSession(session_type, title)
        for session_type, title in db.execute(
            select(TrainingSession.type, TrainingSession.title)
            .where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.date.between(monday, sunday),
                TrainingSession.planning_key.is_not(None),
                TrainingSession.type != "rest",
            )
            .order_by(TrainingSession.date)
        )
    )
    constraints = db.scalars(select(AthleteConstraint).where(
        AthleteConstraint.athlete_profile_id == athlete_profile_id,
        AthleteConstraint.start_date <= sunday,
        AthleteConstraint.end_date >= monday,
    )).all()
    lost: list[LostDay] = []
    for offset in range(7):
        day = monday + timedelta(days=offset)
        if is_rest_holiday(day):
            lost.append(LostDay(day, "holiday"))
            continue
        for item in constraints:
            blocking = item.availability == "unavailable" or item.running_allowed is False
            if blocking and item.start_date <= day <= item.end_date:
                reason = "stop" if item.constraint_type in PHYSIOLOGICAL_CONSTRAINT_TYPES else "absence"
                lost.append(LostDay(day, reason))
                break
    return week_shape_note(
        usual_weekdays=tuple(int(day) for day in (profile.available_days or [])),
        usual_sessions=int(profile.weekly_sessions or 0),
        lost=tuple(lost),
        sessions=sessions,
        reduced_by_athlete=plan.volume_decision == "reduced",
    )
