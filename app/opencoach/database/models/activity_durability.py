"""Mesure d'endurance d'une sortie longue, gardée pour suivre la progression."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, Float, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


class ActivityDurability(Base):
    __tablename__ = "activity_durability"

    activity_id: Mapped[UUID] = mapped_column(
        ForeignKey("activities.id", ondelete="CASCADE"), primary_key=True
    )

    # Hausse du rapport FC / vitesse en 2e moitié ; NULL = mesure non fiable.
    drift_percent: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Température de l'air pendant la sortie (Open-Meteo).
    temperature_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    weather_checked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    method_version: Mapped[int] = mapped_column(Integer, nullable=False)
