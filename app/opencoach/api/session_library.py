"""Bibliothèque des séances du coach (page catalogue)."""

from fastapi import APIRouter

from opencoach.planning.sessions.library import build_session_library

router = APIRouter(prefix="/api/coach/library", tags=["coach"])


@router.get("")
def get_session_library() -> dict:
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
                        "exercises": [
                            {"label": item.label, "how": item.how, "avoid": item.avoid}
                            for item in session.exercises
                        ],
                    }
                    for session in family.sessions
                ],
            }
            for family in build_session_library()
        ]
    }
