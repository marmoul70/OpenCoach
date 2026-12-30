"""Supprimer une séance en plus (ajoutée à la main ou par une séance guidée).

Une séance du programme ne se supprime pas (elle s'annule) ; une séance déjà sur une montre
non plus (`deletion_refusal`). Ce qui pointe vers la séance part avec elle : débrief, prises
de la séance (rendues au stock). La sortie associée, elle, reste dans les Activités.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from opencoach.api.training_session_serializers import deletion_refusal
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.services import nutrition_stock

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])


@router.delete("/{session_id}", status_code=204)
def delete_training_session(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    from opencoach.database.models import NutritionConsumption, SessionExecutionAnalysis

    repository = SqlTrainingSessionRepository(db)
    session = repository.get_session(athlete_profile_id, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    refusal = deletion_refusal(session)
    if refusal:
        raise HTTPException(status_code=409, detail=refusal)

    for row in db.scalars(
        select(NutritionConsumption).where(
            NutritionConsumption.athlete_profile_id == athlete_profile_id,
            NutritionConsumption.training_session_id == session_id,
        )
    ):
        if row.activity_id is None:
            nutrition_stock.give_back(db, athlete_profile_id, row.allocations or [])
            db.delete(row)
        else:
            # La même prise vaut aussi pour la sortie : elle reste, rattachée à la sortie seule.
            row.training_session_id = None
    db.execute(delete(SessionExecutionAnalysis).where(SessionExecutionAnalysis.training_session_id == session_id))
    db.flush()
    repository.delete_session(athlete_profile_id, session_id)
    return Response(status_code=204)
