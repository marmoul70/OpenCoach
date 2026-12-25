"""Allures selon la météo : proposition du coach, validée ou non par l'athlète."""

from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.services.weather_pace import decide_weather_pace, weather_pace_proposal

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])


class WeatherPaceResponse(BaseModel):
    status: str
    message: str
    temperature_c: int | None
    percent: float | None
    planned: tuple[str, str] | None
    adjusted: tuple[str, str] | None
    on_watch: bool
    watch_message: str | None = None


class WeatherPaceDecision(BaseModel):
    decision: Literal["accept", "decline"]


def _response(proposal, watch_message: str | None = None) -> WeatherPaceResponse | None:
    if proposal is None:
        return None
    return WeatherPaceResponse(
        status=proposal.status, message=proposal.message, temperature_c=proposal.temperature_c,
        percent=proposal.percent, planned=proposal.planned, adjusted=proposal.adjusted,
        on_watch=proposal.on_watch, watch_message=watch_message,
    )


@router.get("/{session_id}/weather-pace", response_model=WeatherPaceResponse | None)
def get_weather_pace(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> WeatherPaceResponse | None:
    try:
        return _response(weather_pace_proposal(db, athlete_profile_id, session_id, today=date.today()))
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error


@router.post("/{session_id}/weather-pace", response_model=WeatherPaceResponse | None)
def post_weather_pace(
    session_id: UUID,
    payload: WeatherPaceDecision,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> WeatherPaceResponse | None:
    today = date.today()
    try:
        changed = decide_weather_pace(db, athlete_profile_id, session_id, payload.decision, today=today)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    proposal = weather_pace_proposal(db, athlete_profile_id, session_id, today=today)
    watch_message = None
    if changed and proposal is not None and proposal.on_watch:
        # Déjà sur la montre : on renvoie la séance (même identifiant, pas de doublon).
        from opencoach.api.coros import CorosWorkoutPushRequest, push_training_session_to_coros

        try:
            push_training_session_to_coros(session_id, CorosWorkoutPushRequest(), athlete_profile_id=athlete_profile_id, db=db)
            watch_message = "Séance mise à jour sur ta montre."
        except Exception:  # noqa: BLE001
            watch_message = "Allures changées, mais l'envoi à la montre a échoué : renvoie la séance depuis « Options »."
    return _response(proposal, watch_message)
