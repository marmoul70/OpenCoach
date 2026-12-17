"""Ce que l'athlète a pris pendant une séance ou une sortie."""

from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class NutritionConsumption(Base):
    """Un produit pris, en portions.

    Produit, séance et sortie ne sont pas des clés étrangères : la ligne
    garde son nom et ses valeurs même s'ils disparaissent. ``allocations``
    note les lots entamés, pour leur rendre les portions si on corrige.
    """

    __tablename__ = "nutrition_consumptions"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    product_id: Mapped[UUID] = mapped_column(nullable=False)
    training_session_id: Mapped[UUID | None] = mapped_column(nullable=True, index=True)
    activity_id: Mapped[UUID | None] = mapped_column(nullable=True, index=True)
    consumed_on: Mapped[date] = mapped_column(Date, nullable=False)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    servings: Mapped[float] = mapped_column(Float, nullable=False)
    # Par portion, au moment de la saisie.
    carbohydrates_g: Mapped[float] = mapped_column(Float, nullable=False)
    sodium_mg: Mapped[float | None] = mapped_column(Float, nullable=True)
    allocations: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
