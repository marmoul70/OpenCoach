"""Mes séances de renfo et historique des séances faites (hors charge)."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import SavedStrengthSession, StrengthLog, TrainingSession
from opencoach.planning.sessions.exercises.catalog import CATALOG
from opencoach.planning.sessions.prescription.strength import parse_strength_exercises

MAX_SAVED = 50
MAX_EXERCISES = 12
# Exercices faits dans ces jours-là : moins prioritaires dans les séances créées.
RECENT_DAYS = 21


class StrengthSessionError(ValueError):
    pass


def clean_exercises(items: list[dict]) -> list[dict]:
    """Exercices du catalogue seulement, doses bornées ; refus clair sinon."""

    if not items:
        raise StrengthSessionError("Ajoute au moins un exercice.")
    if len(items) > MAX_EXERCISES:
        raise StrengthSessionError(f"{MAX_EXERCISES} exercices au plus.")
    cleaned = []
    for item in items:
        name = str(item.get("name", "")).strip()
        if name not in CATALOG:
            raise StrengthSessionError(f"Exercice inconnu : {name or '?'}.")
        reps = str(item.get("reps", "")).strip()[:40] or "10"
        sets = max(1, min(10, int(item.get("sets") or 3)))
        cleaned.append({"name": name, "sets": sets, "reps": reps})
    return cleaned


def list_saved(db: Session, athlete_profile_id: UUID) -> list[SavedStrengthSession]:
    return list(db.scalars(
        select(SavedStrengthSession)
        .where(SavedStrengthSession.athlete_profile_id == athlete_profile_id)
        .order_by(SavedStrengthSession.updated_at.desc())
    ))


def get_saved(db: Session, athlete_profile_id: UUID, saved_id: UUID) -> SavedStrengthSession | None:
    row = db.get(SavedStrengthSession, saved_id)
    return row if row is not None and row.athlete_profile_id == athlete_profile_id else None


def save(db: Session, athlete_profile_id: UUID, name: str, exercises: list[dict], saved_id: UUID | None = None) -> SavedStrengthSession:
    title = name.strip()[:120] or "Ma séance de renfo"
    cleaned = clean_exercises(exercises)
    if saved_id is None:
        if len(list_saved(db, athlete_profile_id)) >= MAX_SAVED:
            raise StrengthSessionError(f"{MAX_SAVED} séances gardées au plus : supprimes-en une.")
        row = SavedStrengthSession(athlete_profile_id=athlete_profile_id, name=title, exercises=cleaned)
        db.add(row)
    else:
        row = get_saved(db, athlete_profile_id, saved_id)
        if row is None:
            raise LookupError(saved_id)
        row.name = title
        row.exercises = cleaned
    db.commit()
    db.refresh(row)
    return row


def delete(db: Session, athlete_profile_id: UUID, saved_id: UUID) -> bool:
    row = get_saved(db, athlete_profile_id, saved_id)
    if row is None:
        return False
    db.delete(row)
    db.commit()
    return True


def log_done(db: Session, athlete_profile_id: UUID, today: date, title: str, exercises: list[dict], saved_id: UUID | None) -> StrengthLog:
    cleaned = clean_exercises(exercises)
    log = StrengthLog(athlete_profile_id=athlete_profile_id, done_on=today, title=title.strip()[:120] or "Renforcement", exercises=cleaned)
    db.add(log)
    if saved_id is not None and (row := get_saved(db, athlete_profile_id, saved_id)) is not None:
        row.last_done_on = today
    db.commit()
    return log


def recent_exercise_names(db: Session, athlete_profile_id: UUID, today: date, days: int = RECENT_DAYS) -> frozenset[str]:
    """Exercices faits récemment : séances à la carte terminées et séances de renfo du Plan faites."""

    start = today - timedelta(days=days)
    names = {
        item.get("name")
        for log in db.scalars(select(StrengthLog).where(
            StrengthLog.athlete_profile_id == athlete_profile_id,
            StrengthLog.done_on >= start,
            StrengthLog.done_on <= today,
        ))
        for item in (log.exercises or [])
        if isinstance(item, dict)
    }
    for session in db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.type.like("strength%"),
        TrainingSession.status == "completed",
        TrainingSession.date >= start,
        TrainingSession.date <= today,
    )):
        structure = (session.prescription or {}).get("work_structure")
        description = structure.get("description") if isinstance(structure, dict) else None
        names.update(item.name for item in parse_strength_exercises(description or ""))
    return frozenset(name for name in names if name)


def history(db: Session, athlete_profile_id: UUID, limit: int = 20) -> list[StrengthLog]:
    return list(db.scalars(
        select(StrengthLog)
        .where(StrengthLog.athlete_profile_id == athlete_profile_id)
        .order_by(StrengthLog.done_on.desc(), StrengthLog.created_at.desc())
        .limit(limit)
    ))
