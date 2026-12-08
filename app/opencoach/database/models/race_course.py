"""Parcours GPX importé pour une course."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    DateTime,
    Float,
    ForeignKey,
    String,
)
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)

from opencoach.database.base import Base


class RaceCourse(Base):
    """Trace rééchantillonnée et points de passage d'une course."""

    __tablename__ = "race_courses"

    id: Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid4,
    )

    race_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "races.id",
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

    file_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    distance_km: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    elevation_gain_m: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    elevation_loss_m: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    # [[latitude, longitude, distance_m, altitude_m], ...] tous les ~20 m.
    points: Mapped[list] = mapped_column(
        JSON,
        nullable=False,
    )

    # [{name, kind, distance_km, latitude, longitude}, ...]
    waypoints: Mapped[list] = mapped_column(
        JSON,
        nullable=False,
        default=list,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
