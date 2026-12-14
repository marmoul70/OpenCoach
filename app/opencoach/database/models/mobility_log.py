"""Séances de souplesse faites (hors charge et hors programme)."""

from datetime import date as Date
from uuid import UUID, uuid4

from sqlalchemy import Date as SqlDate
from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


class MobilityLog(Base):
    __tablename__ = "mobility_logs"
    __table_args__ = (
        UniqueConstraint("athlete_profile_id", "date", name="uq_mobility_logs_profile_date"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    date: Mapped[Date] = mapped_column(SqlDate, nullable=False)
    routine: Mapped[str] = mapped_column(String(20), nullable=False)
