"""Services de consultation du planning d'entraînement."""

from __future__ import annotations

from datetime import date
from uuid import UUID

from opencoach.database.repositories import TrainingSessionRepository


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
