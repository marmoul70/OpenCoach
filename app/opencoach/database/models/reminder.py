"""Rappels datés de l'athlète (ouverture d'inscriptions, matériel à commander…)."""

from datetime import date as Date
from datetime import datetime, time, timezone
from uuid import UUID, uuid4

from sqlalchemy import Date as SqlDate
from sqlalchemy import DateTime, ForeignKey, String, Time
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Reminder(Base):
    __tablename__ = "reminders"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Jour et heure de Paris.
    remind_on: Mapped[Date] = mapped_column(SqlDate, nullable=False)
    remind_at: Mapped[time] = mapped_column(Time, nullable=False, default=time(9, 0))
    # Course concernée, sans clé étrangère : le rappel survit à la suppression de la course.
    race_id: Mapped[UUID | None] = mapped_column(nullable=True)
    # Notification partie (UTC) : jamais deux fois.
    sent_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    # Vu par l'athlète sur la page Rappels (UTC) : sans lui, le rappel parti met une pastille dans le menu.
    seen_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
