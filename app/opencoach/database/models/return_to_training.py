"""Suivi d'une reprise après blessure ou maladie."""

from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
)
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)

from opencoach.database.base import Base


class ReturnToTrainingProgress(Base):
    """Paliers validés par l'athlète et réponses du feu vert final."""

    __tablename__ = "return_to_training_progress"

    id: Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid4,
    )

    constraint_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "athlete_constraints.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        unique=True,
    )

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "athlete_profiles.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    # Nombre de paliers franchis sans douleur ni rechute.
    validated_steps: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    # Début du palier en cours (repart à zéro après une rechute).
    step_started_on: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    setbacks: Mapped[int] = mapped_column(
        Integer,
        default=0,
        nullable=False,
    )

    symptoms_free: Mapped[bool | None] = mapped_column(
        Boolean,
        nullable=True,
    )

    feels_ready: Mapped[bool | None] = mapped_column(
        Boolean,
        nullable=True,
    )

    clearance_confirmed: Mapped[bool | None] = mapped_column(
        Boolean,
        nullable=True,
    )

    completed_on: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
