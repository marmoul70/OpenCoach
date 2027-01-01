"""Tests de terrain guidés : programmer un test, lire et appliquer son résultat."""

from __future__ import annotations

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.session_answers import FieldTestAnswer, FieldTestScheduled, TestSuggestionAnswer
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.services.field_tests import (
    FieldTestError,
    apply_field_test,
    field_test_status,
    schedule_field_test,
)

router = APIRouter(tags=["field-tests"])


class ScheduleRequest(BaseModel):
    test: str
    date: date


@router.post("/api/coach/field-tests", status_code=201)
def post_field_test(
    payload: ScheduleRequest,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> FieldTestScheduled:
    if payload.date < date.today():
        raise HTTPException(status_code=422, detail="Choisis aujourd'hui ou un jour à venir.")
    try:
        session_id = schedule_field_test(db, athlete_profile_id, key=payload.test, day=payload.date)
    except FieldTestError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"session_id": str(session_id)}


@router.get("/api/training-sessions/{session_id}/field-test")
def get_field_test(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> FieldTestAnswer:
    try:
        return field_test_status(db, athlete_profile_id, session_id)
    except FieldTestError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/api/training-sessions/{session_id}/field-test/apply")
def post_field_test_apply(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> FieldTestAnswer:
    try:
        return apply_field_test(db, athlete_profile_id, session_id)
    except FieldTestError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/api/coach/test-suggestion")
def get_test_suggestion(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> TestSuggestionAnswer:
    """Test de terrain conseillé (semaine allégée, 8 semaines après le dernier), ou rien.

    Une proposition seulement : l'athlète le programme lui-même, ou non.
    """

    from opencoach.services.monthly_report import paris_today
    from opencoach.services.field_test_suggestion import suggested_test_for

    suggestion = suggested_test_for(db, athlete_profile_id, paris_today())
    if suggestion is None:
        return {"suggestion": None}
    return {
        "suggestion": {
            "test": suggestion.test,
            "title": suggestion.title,
            "date": suggestion.day.isoformat() if suggestion.day else None,
            "replaces_session_id": suggestion.replaces_session_id,
            "why": suggestion.why,
            "last_tested": suggestion.last_tested.isoformat() if suggestion.last_tested else None,
            # Démarrage : sorties de préparation faites / attendues (sinon null).
            "runs_done": suggestion.runs_done,
            "runs_needed": suggestion.runs_needed,
        }
    }
