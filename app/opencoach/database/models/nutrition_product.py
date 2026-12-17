"""Produits de ravitaillement de l'athlète (gels, compotes, poudre de boisson…)."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class NutritionProduct(Base):
    """Un produit, valeurs par portion (un gel, une compote, une dose de poudre)."""

    __tablename__ = "nutrition_products"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # "gel", "compote", "drink", "bar", "chew" ou "other".
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    brand: Mapped[str | None] = mapped_column(String(80), nullable=True)
    carbohydrates_g: Mapped[float] = mapped_column(Float, nullable=False)
    sodium_mg: Mapped[float | None] = mapped_column(Float, nullable=True)
    caffeine_mg: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Poudre : volume d'eau pour une dose (ml).
    serving_volume_ml: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Code-barres de l'emballage acheté (EAN-13 le plus souvent).
    barcode: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # Portions par emballage (boîte de 10). Poudre : déduites du poids du
    # sachet et de celui d'une dose.
    pack_servings: Mapped[float | None] = mapped_column(Float, nullable=True)
    pack_weight_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    serving_weight_g: Mapped[float | None] = mapped_column(Float, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    @property
    def servings_per_pack(self) -> float | None:
        if self.pack_weight_g and self.serving_weight_g:
            return round(self.pack_weight_g / self.serving_weight_g, 1)
        return self.pack_servings

    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
