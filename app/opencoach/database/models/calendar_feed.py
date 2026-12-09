"""Lien d'abonnement à l'agenda des courses (un par athlète)."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


class CalendarFeed(Base):
    """Jeton secret du flux iCalendar des courses.

    Le jeton n'est jamais stocké en clair : son empreinte SHA-256 sert à
    retrouver le flux, sa version chiffrée (Fernet) à réafficher le lien.
    """

    __tablename__ = "calendar_feeds"

    id: Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid4,
    )

    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey(
            "athlete_profiles.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        unique=True,
    )

    token_hash: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        unique=True,
    )

    token_encrypted: Mapped[bytes] = mapped_column(
        LargeBinary,
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        nullable=False,
    )
