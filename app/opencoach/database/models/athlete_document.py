"""Documents de l'athlète (pièce d'identité, licence, personne à prévenir).

Les informations et les fichiers sont chiffrés (clé ``OPENCOACH_SECRET_KEY``) :
seule la date de fin reste lisible, pour les rappels.
"""

from datetime import date, datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, LargeBinary, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AthleteDocument(Base):
    __tablename__ = "athlete_documents"
    __table_args__ = (UniqueConstraint("athlete_profile_id", "kind", name="uq_athlete_documents_kind"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    athlete_profile_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_profiles.id", ondelete="CASCADE"), nullable=False, index=True,
    )
    # identity, licence, emergency
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    expires_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    fields_encrypted: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    alerts_sent: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)


class AthleteDocumentFile(Base):
    __tablename__ = "athlete_document_files"
    __table_args__ = (UniqueConstraint("document_id", "side", name="uq_athlete_document_files_side"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    document_id: Mapped[UUID] = mapped_column(
        ForeignKey("athlete_documents.id", ondelete="CASCADE"), nullable=False, index=True,
    )
    # front (recto), back (verso)
    side: Mapped[str] = mapped_column(String(10), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type: Mapped[str] = mapped_column(String(50), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    data_encrypted: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
