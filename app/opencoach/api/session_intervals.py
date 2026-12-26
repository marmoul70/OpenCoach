"""Envoyer une séance à Intervals.icu tout de suite.

Sans ce bouton, la séance part la veille à 20 h (et le lundi avec le débrief du
dimanche). Un athlète Garmin, Suunto ou Polar la reçoit ensuite sur sa montre
si Intervals.icu y envoie ses séances.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.coaching.dependencies import build_intervals_workout_sync_service
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.services.intervals_workout_sync import WorkoutSyncStatus

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])


class IntervalsSendResponse(BaseModel):
    status: str
    message: str


def _connected(db: Session, athlete_profile_id: UUID) -> bool:
    from opencoach.database.repositories import SqlIntegrationConnectionRepository

    connection = SqlIntegrationConnectionRepository(db).get_connection(athlete_profile_id, "intervals")
    return connection is not None and connection.enabled and connection.secret_configured


@router.post("/{session_id}/intervals", response_model=IntervalsSendResponse)
def send_session_to_intervals(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> IntervalsSendResponse:
    repository = SqlTrainingSessionRepository(db)
    session = repository.get_session(athlete_profile_id, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    if session.status != "planned":
        raise HTTPException(status_code=409, detail="Seule une séance à faire peut être envoyée.")
    if not _connected(db, athlete_profile_id):
        raise HTTPException(status_code=409, detail="Intervals.icu n'est pas relié : branche-le dans Réglages.")

    result = build_intervals_workout_sync_service(db=db, training_session_repository=repository).sync_period(
        athlete_profile_id=athlete_profile_id,
        start_date=session.date,
        end_date=session.date,
        session_id=session_id,
    )
    item = next((entry for entry in result.items if entry.session_id == session_id), None)
    if item is None or item.status is WorkoutSyncStatus.FAILED:
        detail = (item.error if item else None) or "Intervals.icu n'a pas répondu."
        raise HTTPException(status_code=502, detail=f"Envoi à Intervals.icu impossible : {detail}")
    if item.status is WorkoutSyncStatus.SKIPPED and not session.intervals_external_id:
        raise HTTPException(status_code=409, detail="Cette séance n'a pas d'étapes à envoyer.")
    already = item.status is WorkoutSyncStatus.SKIPPED
    return IntervalsSendResponse(
        status="synced",
        message="Déjà à jour dans Intervals.icu." if already else "Séance envoyée à Intervals.icu.",
    )
