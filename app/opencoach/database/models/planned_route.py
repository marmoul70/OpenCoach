"""Parcours dessiné ou importé par l'athlète (page Navigation)."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import JSON, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class PlannedRoute(Base):
    __tablename__ = "planned_routes"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Sortie d'origine, sans clé étrangère : le parcours survit à sa suppression.
    activity_id: Mapped[UUID | None] = mapped_column(nullable=True)

    name: Mapped[str] = mapped_column(String(120), nullable=False)

    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    elevation_gain_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    elevation_loss_m: Mapped[float | None] = mapped_column(Float, nullable=True)

    # [[latitude, longitude], ...] : points déplaçables.
    anchors: Mapped[list] = mapped_column(JSON, nullable=False)
    # [{mode, points: [[latitude, longitude, altitude], ...]}, ...]
    legs: Mapped[list] = mapped_column(JSON, nullable=False)
    # [{name, latitude, longitude}, ...] : repères d'un GPX importé.
    waypoints: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    # Trace allégée pour la liste.
    preview: Mapped[list] = mapped_column(JSON, nullable=False)

    # Empreinte du GPX déjà rangé dans COROS : COROS refuse un doublon.
    coros_sent_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
