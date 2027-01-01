"""Séances et exercices favoris / à éviter (bibliothèque de séances)."""

from __future__ import annotations

from dataclasses import replace
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import AthleteProfile, TrainingSession
from opencoach.database.models.session_preference import SessionPreference
from opencoach.planning.sessions.athlete_swap import is_athlete_move, is_athlete_swap
from opencoach.planning.sessions.variant_preferences import VariantPreferences
from opencoach.planning.athlete.level import starting_sessions
from opencoach.services import strength_sessions
from opencoach.services.effort_history import load_long_run_speed
from opencoach.services.level_suggestion import discovering

PREFERENCES = ("favorite", "avoid")
_MAX_NAME_LENGTH = 255

# Au-delà, l'acquis d'une séance est considéré comme perdu : la progression
# redescend d'elle-même après une coupure.
_PROGRESSION_WEEKS = 10


def preference_map(db: Session, athlete_profile_id: UUID) -> dict[str, str]:
    rows = db.scalars(
        select(SessionPreference).where(SessionPreference.athlete_profile_id == athlete_profile_id)
    ).all()
    return {row.name: row.preference for row in rows}


def recent_session_counts(db: Session, athlete_profile_id: UUID) -> dict[str, int]:
    """Séances faites par type : une séance manquée ne fait pas progresser."""

    today = date.today()
    return {
        session_type: count
        for session_type, count in db.execute(
            select(TrainingSession.type, func.count())
            .where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.status == "completed",
                TrainingSession.date >= today - timedelta(weeks=_PROGRESSION_WEEKS),
                TrainingSession.date <= today,
            )
            .group_by(TrainingSession.type)
        )
    }


def prescribed_work_seconds(prescription: dict | None) -> frozenset[int]:
    """Durée des répétitions d'une séance enregistrée ; vide si elle varie."""

    structure = (prescription or {}).get("work_structure") or {}
    seconds = {
        interval["work_duration"] * (60 if interval.get("work_unit") == "minutes" else 1)
        for interval in structure.get("intervals") or []
        if interval.get("work_duration")
    }
    return frozenset(seconds) if len(seconds) == 1 else frozenset()


def planned_work_seconds(
    db: Session,
    athlete_profile_id: UUID,
    day: date,
    *,
    exclude_id: UUID | None = None,
    kept_only: bool = False,
) -> frozenset[int]:
    """Durées de répétition des séances de la semaine de ``day``.

    ``kept_only`` : seulement celles qu'une semaine refaite ne remplace pas
    (faites, échangées ou déplacées par l'athlète).
    """

    monday = day - timedelta(days=day.weekday())
    rows = db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date >= monday,
            TrainingSession.date <= monday + timedelta(days=6),
            TrainingSession.status.in_(("planned", "completed")),
        )
    )
    return frozenset().union(*(
        prescribed_work_seconds(row.prescription)
        for row in rows
        if row.id != exclude_id
        and (
            not kept_only
            or row.status == "completed"
            or is_athlete_swap(row)
            or is_athlete_move(row)
        )
    ))


def load_variant_preferences(db: Session, athlete_profile_id: UUID) -> VariantPreferences:
    preferences = preference_map(db, athlete_profile_id)
    today = date.today()
    profile = db.get(AthleteProfile, athlete_profile_id)
    return replace(
        VariantPreferences.of(
            favorites=[name for name, value in preferences.items() if value == "favorite"],
            avoided=[name for name, value in preferences.items() if value == "avoid"],
            recent_sessions=recent_session_counts(db, athlete_profile_id),
        ),
        starting_sessions=starting_sessions(
            profile.experience if profile is not None else None,
            discovery=discovering(db, athlete_profile_id, today),
        ),
        long_run_speed_kmh=load_long_run_speed(
            db, athlete_profile_id=athlete_profile_id, today=today
        ),
        strength=strength_sessions.strength_context(db, athlete_profile_id, today),
    )


def set_preference(db: Session, athlete_profile_id: UUID, name: str, preference: str | None) -> dict[str, str]:
    name = name.strip()
    if not name or len(name) > _MAX_NAME_LENGTH:
        raise ValueError("Nom de séance invalide.")
    if preference is not None and preference not in PREFERENCES:
        raise ValueError("Préférence inconnue.")
    row = db.scalar(
        select(SessionPreference).where(
            SessionPreference.athlete_profile_id == athlete_profile_id,
            SessionPreference.name == name,
        )
    )
    if preference is None:
        if row is not None:
            db.delete(row)
    elif row is None:
        db.add(SessionPreference(athlete_profile_id=athlete_profile_id, name=name, preference=preference))
    else:
        row.preference = preference
    db.commit()
    return preference_map(db, athlete_profile_id)
