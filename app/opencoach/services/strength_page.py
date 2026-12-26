"""Page Renfo : séances de renfo et de musculation faites, à venir, et régularité.

Réunit le renfo du programme (séances `strength*` du Plan), les séances en plus
et les séances à la carte terminées en séance guidée (`strength_logs`).
Lecture seule.
"""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import StrengthLog, TrainingSession
from opencoach.planning.sessions.prescription.strength import StrengthExercise, parse_strength_exercises, strength_minutes

HISTORY_DAYS = 365
HISTORY_LIMIT = 120
UPCOMING_DAYS = 14
REGULARITY_WEEKS = 8


def _exercises_of(session: TrainingSession) -> list[StrengthExercise]:
    structure = (session.prescription or {}).get("work_structure")
    description = structure.get("description") if isinstance(structure, dict) else None
    return list(parse_strength_exercises(description or session.description or ""))


def _dose(exercises: list[StrengthExercise]) -> list[dict]:
    return [{"name": item.name, "sets": item.sets, "reps": item.reps} for item in exercises]


def _log_exercises(log: StrengthLog) -> list[StrengthExercise]:
    found = []
    for item in log.exercises or []:
        if isinstance(item, dict) and item.get("name"):
            try:
                sets = max(1, int(item.get("sets") or 1))
            except (TypeError, ValueError):
                sets = 1
            found.append(StrengthExercise(str(item["name"]), sets, str(item.get("reps") or "")))
    return found


def _session_item(session: TrainingSession) -> dict:
    exercises = _exercises_of(session)
    return {
        "key": f"session:{session.id}",
        "date": session.date.isoformat(),
        "title": session.title,
        "kind": "programme" if session.planning_key else "extra",
        "session_id": str(session.id),
        "minutes": session.duration_minutes or (round(strength_minutes(tuple(exercises))) if exercises else None),
        "exercises": _dose(exercises),
    }


def overview(db: Session, athlete_profile_id: UUID, today: date) -> dict:
    start = today - timedelta(days=HISTORY_DAYS)
    done_sessions = db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.type.like("strength%"),
        TrainingSession.status == "completed",
        TrainingSession.date >= start,
        TrainingSession.date <= today,
    ))
    history = [_session_item(session) for session in done_sessions]
    for log in db.scalars(select(StrengthLog).where(
        StrengthLog.athlete_profile_id == athlete_profile_id,
        StrengthLog.done_on >= start,
        StrengthLog.done_on <= today,
    )):
        exercises = _log_exercises(log)
        history.append({
            "key": f"log:{log.id}",
            "date": log.done_on.isoformat(),
            "title": log.title,
            "kind": "carte",
            "session_id": None,
            "minutes": round(strength_minutes(tuple(exercises))) if exercises else None,
            "exercises": _dose(exercises),
        })
    history.sort(key=lambda item: (item["date"], item["key"]), reverse=True)
    history = history[:HISTORY_LIMIT]

    upcoming = [
        {**_session_item(session), "status": session.status}
        for session in db.scalars(select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.type.like("strength%"),
            TrainingSession.status == "planned",
            TrainingSession.date >= today,
            TrainingSession.date <= today + timedelta(days=UPCOMING_DAYS),
        ).order_by(TrainingSession.date))
    ]

    days = [date.fromisoformat(item["date"]) for item in history]
    monday = today - timedelta(days=today.weekday())
    weeks = []
    for back in range(REGULARITY_WEEKS - 1, -1, -1):
        week_start = monday - timedelta(weeks=back)
        weeks.append({
            "week_start": week_start.isoformat(),
            "count": sum(1 for day in days if week_start <= day < week_start + timedelta(days=7)),
        })
    return {
        "history": history,
        "upcoming": upcoming,
        "stats": {
            "month": sum(1 for day in days if day.year == today.year and day.month == today.month),
            "last_30_days": sum(1 for day in days if day > today - timedelta(days=30)),
            "last_done_on": days[0].isoformat() if days else None,
            "weeks": weeks,
        },
    }
