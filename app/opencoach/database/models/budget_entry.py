"""Dépense liée à un élément de l'athlète (chaussure, course, gel…) ou libre."""

from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class BudgetEntry(Base):
    """Un achat. Plusieurs lignes par élément : rachat, entretien, trajet…

    ``ref_id`` n'est pas une clé étrangère : la dépense reste dans les
    statistiques même si l'élément est supprimé (``label`` garde son nom).
    """

    __tablename__ = "budget_entries"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # "shoe", "bike", "watch", "gear", "race", "nutrition" ou "other".
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    ref_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    # Catégorie au moment de l'achat, pour un élément supprimé depuis.
    category: Mapped[str] = mapped_column(String(20), nullable=False)
    # NULL : prix inconnu (lot de nutrition suivi pour sa péremption).
    amount_cents: Mapped[int | None] = mapped_column(Integer, nullable=True)
    purchased_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(String(300), nullable=True)

    # Nutrition seulement.
    expires_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Portions achetées et restantes. NULL : lot non compté.
    servings: Mapped[float | None] = mapped_column(Float, nullable=True)
    servings_left: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Lot fini ou jeté : plus d'alerte de péremption.
    finished: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Dernière alerte envoyée : "soon" ou "expired".
    expiry_notified: Mapped[str | None] = mapped_column(String(10), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
