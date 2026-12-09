"""Séances ou exercices favoris / à éviter, choisis dans la bibliothèque."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


class SessionPreference(Base):
    """Préférence de l'athlète sur une variante de séance ou un exercice."""

    __tablename__ = "session_preferences"
    __table_args__ = (
        UniqueConstraint("athlete_profile_id", "name", name="uq_session_preferences_profile_name"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Nom de la variante (« 30/30 », « Seuil court »…) ou de l'exercice.
    name: Mapped[str] = mapped_column(String(255), nullable=False)

    # "favorite" ou "avoid".
    preference: Mapped[str] = mapped_column(String(20), nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
    )
