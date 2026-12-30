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

from opencoach.database.models import Activity, StrengthLog, TrainingSession
from opencoach.planning.sessions.prescription.strength import StrengthExercise, parse_strength_exercises, strength_minutes

HISTORY_DAYS = 365
HISTORY_LIMIT = 120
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
        "kind": "programme" if session.planning_key else ("carte" if _log_id(session) else "extra"),
        "session_id": str(session.id),
        "minutes": session.duration_minutes or (round(strength_minutes(tuple(exercises))) if exercises else None),
        "exercises": _dose(exercises),
    }


def _log_id(session: TrainingSession) -> str | None:
    """Séance à la carte terminée en guidé, entrée dans le Plan : la note d'origine n'est plus montrée à part."""

    value = (session.prescription or {}).get("strength_log_id")
    return str(value) if value else None


def _activity_item(activity: Activity) -> dict:
    """La sortie de la montre associée à une séance de renfo faite (jamais associée par OpenCoach)."""

    seconds = activity.moving_time_seconds or activity.elapsed_time_seconds
    return {
        "provider": activity.provider,
        "provider_activity_id": activity.provider_activity_id,
        "name": activity.name,
        "minutes": round(seconds / 60) if seconds else None,
        "average_heart_rate": round(activity.average_heart_rate) if activity.average_heart_rate else None,
        "calories": activity.calories,
    }


def _week(db: Session, athlete_profile_id: UUID, today: date) -> list[dict]:
    """Renfo de la semaine en cours (lundi à dimanche) : à faire, faite (avec la sortie de la montre) ou pas faite."""

    monday = today - timedelta(days=today.weekday())
    sunday = monday + timedelta(days=6)
    items = []
    in_plan: set[str] = set()
    for session in db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.type.like("strength%"),
        TrainingSession.status.in_(("planned", "completed", "skipped", "missed")),
        TrainingSession.date >= monday,
        TrainingSession.date <= sunday,
    )):
        activity = None
        if session.status == "completed" and session.activity_id is not None:
            found = db.get(Activity, session.activity_id)
            if found is not None and found.athlete_profile_id == athlete_profile_id:
                activity = _activity_item(found)
        items.append({**_session_item(session), "status": session.status, "activity": activity})
        if (log_id := _log_id(session)) is not None:
            in_plan.add(log_id)
    for log in db.scalars(select(StrengthLog).where(
        StrengthLog.athlete_profile_id == athlete_profile_id,
        StrengthLog.done_on >= monday,
        StrengthLog.done_on <= sunday,
    )):
        if str(log.id) in in_plan:
            continue
        exercises = _log_exercises(log)
        items.append({
            "key": f"log:{log.id}",
            "date": log.done_on.isoformat(),
            "title": log.title,
            "kind": "carte",
            "session_id": None,
            "minutes": round(strength_minutes(tuple(exercises))) if exercises else None,
            "exercises": _dose(exercises),
            "status": "completed",
            "activity": None,
        })
    items.sort(key=lambda item: (item["date"], item["key"]))
    return items


def overview(db: Session, athlete_profile_id: UUID, today: date) -> dict:
    start = today - timedelta(days=HISTORY_DAYS)
    done_sessions = db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.type.like("strength%"),
        TrainingSession.status == "completed",
        TrainingSession.date >= start,
        TrainingSession.date <= today,
    ))
    done_sessions = list(done_sessions)
    history = [_session_item(session) for session in done_sessions]
    in_plan = {log_id for session in done_sessions if (log_id := _log_id(session)) is not None}
    for log in db.scalars(select(StrengthLog).where(
        StrengthLog.athlete_profile_id == athlete_profile_id,
        StrengthLog.done_on >= start,
        StrengthLog.done_on <= today,
    )):
        if str(log.id) in in_plan:
            continue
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

    week = _week(db, athlete_profile_id, today)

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
        "week": week,
        "stats": {
            "month": sum(1 for day in days if day.year == today.year and day.month == today.month),
            "last_30_days": sum(1 for day in days if day > today - timedelta(days=30)),
            "last_done_on": days[0].isoformat() if days else None,
            "weeks": weeks,
        },
    }
