"""Matériel de l'athlète autre que chaussures, vélos et montres (bâtons, sac, frontale…)."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AthleteGear(Base):
    """Un objet du matériel de l'athlète, rangé dans une catégorie du catalogue."""

    __tablename__ = "athlete_gear"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Clé du catalogue (``equipment.gear_catalog.GEAR_CATEGORIES``).
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    brand: Mapped[str | None] = mapped_column(String(80), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Taille de l'objet (vêtement, gilet, gants…), texte libre.
    size: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Matériel de renfo : poids d'un haltère ou d'une kettlebell, résistance d'un élastique
    # (light, medium, strong, extra) ; le coach dit lequel prendre selon l'exercice.
    load_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_level: Mapped[str | None] = mapped_column(String(12), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
