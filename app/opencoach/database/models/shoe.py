from typing import TYPE_CHECKING
from uuid import UUID

from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from opencoach.database.base import Base

if TYPE_CHECKING:
    from opencoach.database.models.athlete_profile import AthleteProfile


class Shoe(Base):
    """Chaussure de course appartenant à un profil sportif."""

    __tablename__ = "athlete_shoes"

    id: Mapped[str] = mapped_column(
        String(100),
        primary_key=True,
    )

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    model: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    brand: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    category: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
    )

    preferred: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )

    distance_km: Mapped[float] = mapped_column(
        Float,
        default=0,
        nullable=False,
    )

    baseline_distance_km: Mapped[float] = mapped_column(
        Float,
        default=0,
        nullable=False,
    )

    warning_distance_km: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    max_distance_km: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    # Pointure de la paire (texte libre : « 44 », « 44 ⅔ », « US 10 »).
    size: Mapped[str | None] = mapped_column(String(12), nullable=True)

    # Date de la dernière saisie des km : seules les sorties
    # postérieures sont ajoutées automatiquement à la paire.
    mileage_reference_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    athlete_profile: Mapped["AthleteProfile"] = relationship(
        back_populates="shoes",
    )
