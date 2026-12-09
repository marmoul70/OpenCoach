"""Agenda des courses : lien d'abonnement iCalendar (courses seulement)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.security import SecretCipherError
from opencoach.services.race_calendar import (
    calendar_for_token,
    create_feed,
    current_feed_path,
    delete_feed,
)

router = APIRouter(
    prefix="/api/calendar",
    tags=["calendar"],
)


@router.get("/races-feed")
def get_races_feed(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Chemin du lien d'abonnement, ou null s'il n'existe pas."""

    return {"path": current_feed_path(db, athlete_profile_id=athlete_profile_id)}


@router.post("/races-feed")
def regenerate_races_feed(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Crée (ou remplace) le lien d'abonnement."""

    try:
        path = create_feed(db, athlete_profile_id=athlete_profile_id)
    except SecretCipherError:
        raise HTTPException(status_code=503, detail="Clé de chiffrement OpenCoach absente.") from None
    return {"path": path}


@router.delete("/races-feed", status_code=204)
def revoke_races_feed(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    """Supprime le lien : les agendas abonnés ne reçoivent plus rien."""

    delete_feed(db, athlete_profile_id=athlete_profile_id)
    return Response(status_code=204)


@router.get("/feed/{token}.ics")
def races_feed(token: str, db: Session = Depends(get_db)) -> Response:
    """Flux public (jeton secret dans l'adresse), lu par les agendas."""

    document = calendar_for_token(db, token)
    if document is None:
        raise HTTPException(status_code=404, detail="Agenda introuvable.")
    return Response(
        content=document,
        media_type="text/calendar; charset=utf-8",
        headers={
            "Content-Disposition": 'inline; filename="courses-opencoach.ics"',
            "Cache-Control": "private, max-age=900",
            "X-Robots-Tag": "noindex",
        },
    )
