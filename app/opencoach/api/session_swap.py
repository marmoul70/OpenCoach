"""Échanger une séance planifiée contre une autre de la bibliothèque."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.session_answers import SwapOptionsAnswer
from opencoach.api.profile import get_profile_service
from opencoach.api.training_session_serializers import to_response
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.repositories.sql_physiological_measurement import (
    SqlPhysiologicalMeasurementRepository,
)
from opencoach.database.session import get_db
from opencoach.planning.physiology.snapshot_service import (
    PhysiologicalCalibrationSnapshotService,
)
from opencoach.services import ProfileService
from opencoach.services.course_terrain import load_course_terrain
from opencoach.services.session_preferences import load_variant_preferences
from opencoach.services.session_swap import SessionSwapError, SessionSwapService, main_summary

router = APIRouter(prefix="/api/training-sessions", tags=["training"])


class SessionSwapPayload(BaseModel):
    key: str


def _service(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    profile_service: ProfileService = Depends(get_profile_service),
    db: Session = Depends(get_db),
) -> SessionSwapService:
    physiology = PhysiologicalCalibrationSnapshotService(
        measurement_repository=SqlPhysiologicalMeasurementRepository(db)
    )

    def physiology_provider(day: date):
        try:
            return physiology.build(
                athlete_profile_id=athlete_profile_id,
                athlete=profile_service.get_profile(),
                reference_date=day,
            )
        except Exception:  # noqa: BLE001 - sans physiologie, séances en ressenti
            return None

    def terrain_provider(day: date):
        try:
            return load_course_terrain(db, athlete_profile_id=athlete_profile_id, reference_date=day)
        except Exception:  # noqa: BLE001 - sans parcours, séances génériques
            return None

    loaded: list = []

    def preferences_provider():
        # Lues une seule fois par requête : chaque séance proposée en a besoin.
        if not loaded:
            loaded.append(load_variant_preferences(db, athlete_profile_id))
        return loaded[0]

    return SessionSwapService(
        db=db,
        athlete_profile_id=athlete_profile_id,
        physiology_provider=physiology_provider,
        course_terrain_provider=terrain_provider,
        preferences_provider=preferences_provider,
    )


def _call(action):
    try:
        return action()
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except SessionSwapError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/{session_id}/swap-options")
def get_swap_options(session_id: UUID, service: SessionSwapService = Depends(_service)) -> SwapOptionsAnswer:
    """Séances proposées à la place : autres formes, puis séances voisines."""

    options = _call(lambda: service.options(session_id))
    return {
        "options": [
            {
                "key": option.key,
                "kind": option.kind,
                "type": option.session.type,
                "title": option.session.title,
                "description": option.session.description,
                "summary": main_summary(option.session),
                "duration_minutes": option.session.duration_minutes,
                "distance_km": option.session.distance_km,
                "intensity": option.session.intensity,
            }
            for option in options
        ]
    }


@router.post("/{session_id}/swap")
def swap_session(
    session_id: UUID,
    payload: SessionSwapPayload,
    service: SessionSwapService = Depends(_service),
):
    """Remplace la séance par l'option choisie (conservée si la semaine est régénérée)."""

    return to_response(_call(lambda: service.apply(session_id, payload.key)))
