"""Séances de renforcement de l'athlète : celles qu'il garde, et celles qu'il a faites.

Hors charge et hors programme : elles servent à relancer une séance aimée et à
varier les exercices des prochaines séances créées (générateur, coach).
"""

from datetime import date as Date
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import JSON, Date as SqlDate
from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class SavedStrengthSession(Base):
    """« Mes séances » : une séance composée ou créée par le coach, gardée pour la refaire."""

    __tablename__ = "saved_strength_sessions"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    # [{"name", "sets", "reps"}] : exercices du catalogue, dans l'ordre.
    exercises: Mapped[list] = mapped_column(JSON, nullable=False)
    last_done_on: Mapped[Date | None] = mapped_column(SqlDate, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)


class StrengthLog(Base):
    """Séance de renfo à la carte faite jusqu'au bout (séance guidée terminée)."""

    __tablename__ = "strength_logs"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    done_on: Mapped[Date] = mapped_column(SqlDate, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    exercises: Mapped[list] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)


class StrengthFeeling(Base):
    """Ressenti de fin de séance de renfo (trop facile, juste bien, trop dur) : règle la suivante."""

    __tablename__ = "strength_feelings"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    done_on: Mapped[Date] = mapped_column(SqlDate, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    # easy, good ou hard.
    feeling: Mapped[str] = mapped_column(String(10), nullable=False)
    # Noms des exercices de la séance (catalogue).
    exercises: Mapped[list] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
