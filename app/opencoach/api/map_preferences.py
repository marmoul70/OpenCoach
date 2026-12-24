"""Réglages → Cartes : fond de carte par défaut du compte."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_user_id
from opencoach.database.models import User
from opencoach.database.session import get_db

router = APIRouter(prefix="/api/map-preferences", tags=["maps"])


class MapPreferences(BaseModel):
    # Mêmes clés que ``frontend/src/core/map/mapLayers.ts``.
    layer: Literal["trail", "relief", "ign", "photo", "osm"] = "trail"
    # Sentiers balisés affichés par-dessus le fond, page Navigation.
    marked_trails: bool = False
    # Cartes de chaleur de la page Navigation : traces de l'athlète, traces publiques OSM.
    heatmap: bool = False
    osm_traces: bool = False


def _user(session: Session, user_id: UUID) -> User:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Compte introuvable.")
    return user


@router.get("", response_model=MapPreferences)
def get_map_preferences(
    user_id: UUID = Depends(get_current_user_id),
    session: Session = Depends(get_db),
) -> MapPreferences:
    try:
        return MapPreferences.model_validate(_user(session, user_id).map_preferences or {})
    except ValidationError:
        # Fond retiré depuis : retour au réglage d'origine.
        return MapPreferences()


@router.put("", response_model=MapPreferences)
def put_map_preferences(
    preferences: MapPreferences,
    user_id: UUID = Depends(get_current_user_id),
    session: Session = Depends(get_db),
) -> MapPreferences:
    _user(session, user_id).map_preferences = preferences.model_dump()
    session.commit()
    return preferences
