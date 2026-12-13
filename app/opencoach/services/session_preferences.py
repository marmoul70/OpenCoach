"""Séances et exercices favoris / à éviter (bibliothèque de séances)."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.database.models import TrainingSession
from opencoach.database.models.session_preference import SessionPreference
from opencoach.planning.sessions.variant_preferences import VariantPreferences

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


def load_variant_preferences(db: Session, athlete_profile_id: UUID) -> VariantPreferences:
    preferences = preference_map(db, athlete_profile_id)
    return VariantPreferences.of(
        favorites=[name for name, value in preferences.items() if value == "favorite"],
        avoided=[name for name, value in preferences.items() if value == "avoid"],
        recent_sessions=recent_session_counts(db, athlete_profile_id),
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
