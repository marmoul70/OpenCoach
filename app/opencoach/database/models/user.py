from datetime import date, datetime, timezone
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import JSON, Boolean, Date, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from opencoach.database.base import Base

if TYPE_CHECKING:
    from opencoach.database.models.athlete_profile import AthleteProfile
    from opencoach.database.models.push_subscription import PushSubscription


class User(Base):
    """Compte utilisateur OpenCoach."""

    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid4,
    )

    email: Mapped[str] = mapped_column(
        String(320),
        unique=True,
        nullable=False,
        index=True,
    )

    username: Mapped[str | None] = mapped_column(
        String(32),
        unique=True,
        nullable=True,
        index=True,
    )

    pin_hash: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    pin_salt: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    password_hash: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # Jour (heure de Paris) de la dernière visite : écrit au plus une fois par jour.
    last_seen_on: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    is_admin: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="0",
        nullable=False,
    )

    # Version des conditions et de la confidentialité acceptée (consentement
    # explicite aux données de santé), et quand.
    terms_version: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )
    terms_accepted_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
    )

    # Dernière année dont le souvenir est parti par e-mail (une fois par an).
    year_souvenir_sent: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    # Coup de pouce « Il te manque une étape » : envoyé une seule fois.
    setup_nudge_sent_on: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    # Types de notifications coupés par l'athlète ({"monthly_summary": false}).
    notification_preferences: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )

    # Fond de carte par défaut ({"layer": "ign", "marked_trails": true}).
    map_preferences: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )

    # Incrémenté pour révoquer toutes les sessions ouvertes du compte.
    session_version: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
        nullable=False,
    )

    athlete_profile: Mapped["AthleteProfile | None"] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )

    push_subscriptions: Mapped[list["PushSubscription"]] = relationship(
        cascade="all, delete-orphan",
    )
