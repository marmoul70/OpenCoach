"""Bibliothèque des séances du coach (page catalogue)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.strength_answers import (
    SessionLibraryAnswer,
    SessionPreferencesAnswer,
)
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.planning.sessions.library import build_session_library
from opencoach.services.session_preferences import preference_map, set_preference

router = APIRouter(prefix="/api/coach/library", tags=["coach"])


@router.get("")
def get_session_library() -> SessionLibraryAnswer:
    """Familles de séances et variantes dont dispose le coach."""

    return {
        "families": [
            {
                "key": family.key,
                "title": family.title,
                "description": family.description,
                "sessions": [
                    {
                        "name": session.name,
                        "phases": list(session.phases),
                        "example": session.example,
                        "preferable": session.preferable,
                        "warmup": list(session.warmup),
                        "cooldown": list(session.cooldown),
                        "start_note": session.start_note,
                        "effort": session.effort,
                        "field_test": session.field_test,
                        "exercises": [
                            {"name": item.name, "label": item.label, "how": item.how, "avoid": item.avoid}
                            for item in session.exercises
                        ],
                    }
                    for session in family.sessions
                ],
            }
            for family in build_session_library()
        ]
    }


class SessionPreferencePayload(BaseModel):
    name: str
    preference: str | None = None


@router.get("/preferences")
def get_session_preferences(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionPreferencesAnswer:
    """Séances et exercices favoris (« favorite ») ou à éviter (« avoid »)."""

    return {"preferences": preference_map(db, athlete_profile_id)}


@router.put("/preferences")
def put_session_preference(
    payload: SessionPreferencePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionPreferencesAnswer:
    """Met une séance en favori, à éviter, ou retire la préférence (null)."""

    try:
        return {"preferences": set_preference(db, athlete_profile_id, payload.name, payload.preference)}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
