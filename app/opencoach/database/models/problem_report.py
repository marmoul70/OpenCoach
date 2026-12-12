"""Journal de l'instance : problèmes rencontrés par OpenCoach."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import DateTime, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from opencoach.database.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class ProblemReport(Base):
    """Un problème, regroupé : une répétition augmente ``occurrences``.

    Ne contient ni compte, ni contenu envoyé par l'athlète ; les secrets
    sont masqués avant l'écriture (``services/problem_log.py``).
    """

    __tablename__ = "problem_reports"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    fingerprint: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    # "server", "task" ou "browser".
    source: Mapped[str] = mapped_column(String(10), nullable=False)
    # "error", "warning" ou "refused" (action refusée, 4xx).
    level: Mapped[str] = mapped_column(String(10), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    # Requête, tâche ou page où le problème est arrivé.
    location: Mapped[str | None] = mapped_column(String(200), nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    version: Mapped[str | None] = mapped_column(String(40), nullable=True)
    occurrences: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    first_seen_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now, index=True)
    # Renseigné quand l'administrateur marque le problème comme traité ;
    # effacé si le problème revient.
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    # Dernière notification envoyée aux administrateurs (erreurs seulement).
    notified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
