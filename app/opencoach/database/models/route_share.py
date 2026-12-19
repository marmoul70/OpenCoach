"""Lien public d'un parcours : l'image de la carte et le GPX, pour le partager."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class RouteShare(Base):
    """Un lien par parcours. Le jeton n'est jamais gardé en clair : son
    empreinte SHA-256 retrouve le lien, sa version chiffrée le réaffiche."""

    __tablename__ = "route_shares"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)

    route_id: Mapped[UUID] = mapped_column(
        ForeignKey("planned_routes.id", ondelete="CASCADE"), nullable=False, unique=True
    )

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )

    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)

    token_encrypted: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)

    # Carte dessinée par l'application (PNG), montrée par la page publique.
    image: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, onupdate=_now)
