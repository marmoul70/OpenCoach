"""Cartes : domicile de l'athlète et sa carte de chaleur (« Mes passages »)."""

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile
from opencoach.database.session import get_db
from opencoach.services.personal_heatmap import personal_heatmap

router = APIRouter(prefix="/api/maps", tags=["maps"])


class HomePlace(BaseModel):
    address: str = Field(min_length=1, max_length=255)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


def _profile(db: Session, profile_id: UUID) -> AthleteProfile:
    profile = db.get(AthleteProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profil introuvable.")
    return profile


def _home(profile: AthleteProfile) -> HomePlace | None:
    if not profile.home_address or profile.home_latitude is None or profile.home_longitude is None:
        return None
    return HomePlace(address=profile.home_address, latitude=profile.home_latitude, longitude=profile.home_longitude)


@router.get("/home", response_model=HomePlace | None)
def get_home(
    profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> HomePlace | None:
    return _home(_profile(db, profile_id))


@router.put("/home", response_model=HomePlace)
def put_home(
    home: HomePlace,
    profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> HomePlace:
    profile = _profile(db, profile_id)
    profile.home_address = " ".join(home.address.split())
    profile.home_latitude = round(home.latitude, 6)
    profile.home_longitude = round(home.longitude, 6)
    db.commit()
    return _home(profile)  # type: ignore[return-value]


@router.delete("/home", status_code=204)
def delete_home(
    profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    profile = _profile(db, profile_id)
    profile.home_address = profile.home_latitude = profile.home_longitude = None
    db.commit()
    return Response(status_code=204)


@router.get("/heatmap")
def get_heatmap(
    profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return personal_heatmap(db, profile_id)
