"""Services de consultation du planning d'entraînement."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from opencoach.database.repositories import TrainingSessionRepository
from opencoach.models import TrainingSession


class PlannedTrainingService:
    """Centralise les lectures et agrégats des séances planifiées."""

    def __init__(
        self,
        repository: TrainingSessionRepository,
        athlete_profile_id: UUID,
        *,
        reference_date_provider=date.today,
    ) -> None:
        self.repository = repository
        self.athlete_profile_id = athlete_profile_id
        self.reference_date_provider = reference_date_provider

    def next_planned(self) -> tuple[date, TrainingSession | None]:
        reference_date = self.reference_date_provider()
        candidates = self.repository.list_sessions_between(
            self.athlete_profile_id,
            reference_date,
            reference_date + timedelta(days=365),
        )
        session = next(
            (item for item in candidates if item.status == "planned"),
            None,
        )
        return reference_date, session
