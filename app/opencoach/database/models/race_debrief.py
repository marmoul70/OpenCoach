"""Bilan d'une course, gardé tel qu'il a été établi."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import JSON, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


class RaceDebriefRecord(Base):
    """Un bilan par course ; refait seulement si la course ou sa sortie change."""

    __tablename__ = "race_debriefs"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    race_id: Mapped[UUID] = mapped_column(
        ForeignKey("races.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # Empreinte du résultat, de la sortie et du parcours utilisés.
    signature: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
