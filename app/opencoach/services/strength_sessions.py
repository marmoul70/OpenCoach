"""Mes séances de renfo et historique des séances faites (hors charge)."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteProfile, DailyCheckIn, Race, SavedStrengthSession, StrengthLog, TrainingSession
from opencoach.planning.sessions.exercises.catalog import CATALOG, owned_equipment
from opencoach.planning.sessions.exercises.generator import sore_joints_from_areas
from opencoach.planning.sessions.prescription.strength import parse_strength_exercises
from opencoach.planning.sessions.variant_preferences import StrengthContext

MAX_SAVED = 50
MAX_EXERCISES = 12
# Exercices faits dans ces jours-là : moins prioritaires dans les séances créées.
RECENT_DAYS = 21
# Séances de renfo du Plan prévues ces jours-là, même pas faites : pas deux fois la même.
PLANNED_DAYS = 14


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


def planned_exercise_names(db: Session, athlete_profile_id: UUID, today: date, days: int = PLANNED_DAYS) -> frozenset[str]:
    """Exercices des séances de renfo du Plan des derniers jours, faites ou non : la rotation continue."""

    names: set[str] = set()
    for session in db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.type.like("strength%"),
        TrainingSession.date >= today - timedelta(days=days),
        TrainingSession.date < today,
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


# --- Contexte du renfo du programme (lot 4) ---------------------------------

# Gênes signalées dans le Ressenti ces jours-là : articulations ménagées.
SORE_DAYS = 3
LEVEL_WEEKS = 10
MASTERED_WEEKS = 6
# Course qui descend beaucoup : excentrique des quadriceps à favoriser.
DESCENT_METERS_PER_KM = 20


def sore_joints(db: Session, athlete_profile_id: UUID, today: date) -> frozenset[str]:
    areas = [
        str(item.get("area", ""))
        for checkin in db.scalars(select(DailyCheckIn).where(
            DailyCheckIn.athlete_profile_id == athlete_profile_id,
            DailyCheckIn.date > today - timedelta(days=SORE_DAYS),
            DailyCheckIn.date <= today,
        ))
        for item in (checkin.pain_locations or [])
        if isinstance(item, dict)
    ]
    return sore_joints_from_areas(areas)


def _done_strength(db: Session, athlete_profile_id: UUID, start: date, today: date) -> list[list[str]]:
    """Exercices de chaque séance de renfo faite (programme et à la carte), depuis `start`."""

    sessions: list[list[str]] = [
        [item.get("name") for item in (log.exercises or []) if isinstance(item, dict)]
        for log in db.scalars(select(StrengthLog).where(
            StrengthLog.athlete_profile_id == athlete_profile_id,
            StrengthLog.done_on >= start,
            StrengthLog.done_on <= today,
        ))
    ]
    for session in db.scalars(select(TrainingSession).where(
        TrainingSession.athlete_profile_id == athlete_profile_id,
        TrainingSession.type.like("strength%"),
        TrainingSession.status == "completed",
        TrainingSession.date >= start,
        TrainingSession.date <= today,
    )):
        structure = (session.prescription or {}).get("work_structure")
        description = structure.get("description") if isinstance(structure, dict) else None
        sessions.append([item.name for item in parse_strength_exercises(description or session.description or "")])
    return sessions


def strength_level(done_sessions: int) -> int:
    """1 à 3 d'après les séances de renfo faites sur 10 semaines (une par semaine = niveau 2)."""

    return 1 if done_sessions < 4 else 2 if done_sessions < 12 else 3


def descending_race(db: Session, athlete_profile_id: UUID, today: date) -> bool:
    race = db.scalar(select(Race).where(
        Race.athlete_profile_id == athlete_profile_id,
        Race.status == "planned",
        Race.priority == "primary",
        Race.date >= today,
    ).order_by(Race.date))
    if race is None or not race.distance_km:
        return False
    return (race.elevation_gain_m or 0) / race.distance_km >= DESCENT_METERS_PER_KM


def strength_context(db: Session, athlete_profile_id: UUID, today: date) -> StrengthContext:
    """Matériel, historique, niveau, gênes et course visée : ce que le générateur doit savoir."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    history = _done_strength(db, athlete_profile_id, today - timedelta(weeks=LEVEL_WEEKS), today)
    counts: dict[str, int] = {}
    for names in _done_strength(db, athlete_profile_id, today - timedelta(weeks=MASTERED_WEEKS), today):
        for name in set(names):
            counts[name] = counts.get(name, 0) + 1
    return StrengthContext(
        equipment=owned_equipment(profile.strength_equipment if profile else None),
        recent=recent_exercise_names(db, athlete_profile_id, today) | planned_exercise_names(db, athlete_profile_id, today),
        mastered=frozenset(name for name, count in counts.items() if count >= 2 and name in CATALOG),
        sore_joints=sore_joints(db, athlete_profile_id, today),
        level=strength_level(len([names for names in history if names])),
        prefer_tags=frozenset({"eccentric", "trail"}) if descending_race(db, athlete_profile_id, today) else frozenset(),
    )
