"""Changer la sortie associée à une séance déjà validée.

La séance redevient « à régler » : sortie retirée, débrief effacé (il était calculé
sur l'ancienne sortie). L'athlète choisit ensuite la bonne sortie comme d'habitude,
et le débrief est refait sur elle. Rien n'est associé automatiquement.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete
from sqlalchemy.orm import Session

from opencoach.api.training_session_serializers import to_response
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.schemas.training_session import TrainingSessionResponse
from opencoach.services.field_tests import APPLIED_MARKER

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])


@router.post("/{session_id}/reopen", response_model=TrainingSessionResponse)
def reopen_training_session(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> TrainingSessionResponse:
    from opencoach.database.models import SessionExecutionAnalysis
    from opencoach.database.models import TrainingSession as SessionModel

    row = db.get(SessionModel, session_id)
    if row is None or row.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    if row.activity_id is None:
        raise HTTPException(status_code=409, detail="Aucune sortie n'est associée à cette séance.")
    row.activity_id = None
    row.status = "planned"
    if isinstance(row.prescription, dict) and APPLIED_MARKER in row.prescription:
        # Test de terrain : le résultat pourra être appliqué depuis la nouvelle sortie.
        row.prescription = {key: value for key, value in row.prescription.items() if key != APPLIED_MARKER}
    db.execute(delete(SessionExecutionAnalysis).where(SessionExecutionAnalysis.training_session_id == session_id))
    db.commit()
    session = SqlTrainingSessionRepository(db).get_session(athlete_profile_id, session_id)
    return to_response(session)
