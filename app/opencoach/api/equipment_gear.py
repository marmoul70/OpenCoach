"""Page Matériel : objets de l'athlète, et matériel conseillé pour une course."""

from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.api.race_answers import RaceGearAnswer
from opencoach.api.race_courses import load_race
from opencoach.api.races import get_race_repository, race_plan_input
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteGear, Shoe
from opencoach.database.repositories import SqlRaceRepository
from opencoach.database.session import get_db
from opencoach.equipment.gear_catalog import GEAR_CATEGORIES, strength_load_fields
from opencoach.planning.race_gear import RaceGearInput, race_gear_checklist
from opencoach.planning.race_plan import build_race_plan
from opencoach.planning.readiness.race_readiness import RaceReadinessGoal, estimate_race_duration_minutes

router = APIRouter(tags=["equipment"])


class GearInput(BaseModel):
    category: str
    name: str = Field(min_length=1, max_length=120)
    brand: str | None = Field(default=None, max_length=80)
    notes: str | None = Field(default=None, max_length=300)
    size: str | None = Field(default=None, max_length=20)
    # Renfo : poids (haltères, kettlebell) ou résistance d'un élastique (light, medium, strong, extra).
    load_kg: float | None = Field(default=None, gt=0, le=200)
    band_level: Literal["light", "medium", "strong", "extra"] | None = None
    active: bool = True

    @field_validator("category")
    @classmethod
    def _known_category(cls, value: str) -> str:
        if value not in GEAR_CATEGORIES:
            raise ValueError("Catégorie de matériel inconnue.")
        return value

    @field_validator("name", "brand", "notes", "size")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class GearResponse(BaseModel):
    id: UUID
    category: str
    category_label: str
    name: str
    brand: str | None
    notes: str | None
    size: str | None = None
    load_kg: float | None = None
    band_level: str | None = None
    active: bool


def _response(item: AthleteGear) -> GearResponse:
    return GearResponse(
        id=item.id,
        category=item.category,
        category_label=GEAR_CATEGORIES.get(item.category, item.category),
        name=item.name,
        brand=item.brand,
        notes=item.notes,
        size=item.size,
        load_kg=item.load_kg,
        band_level=item.band_level,
        active=item.active,
    )


def _load(db: Session, athlete_profile_id: UUID, gear_id: UUID) -> AthleteGear:
    item = db.get(AthleteGear, gear_id)
    if item is None or item.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Matériel introuvable.")
    return item


@router.get("/api/equipment/gear/categories")
def get_gear_categories() -> list[dict[str, str]]:
    return [{"key": key, "label": label} for key, label in GEAR_CATEGORIES.items()]


@router.get("/api/equipment/gear", response_model=list[GearResponse])
def list_gear(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[GearResponse]:
    items = db.scalars(
        select(AthleteGear)
        .where(AthleteGear.athlete_profile_id == athlete_profile_id)
        .order_by(AthleteGear.category, AthleteGear.name)
    ).all()
    return [_response(item) for item in items]


@router.post("/api/equipment/gear", response_model=GearResponse, status_code=201)
def create_gear(
    payload: GearInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> GearResponse:
    fields = payload.model_dump()
    fields.update(strength_load_fields(payload.category, payload.load_kg, payload.band_level))
    item = AthleteGear(athlete_profile_id=athlete_profile_id, **fields)
    db.add(item)
    db.commit()
    db.refresh(item)
    return _response(item)


@router.put("/api/equipment/gear/{gear_id}", response_model=GearResponse)
def update_gear(
    gear_id: UUID,
    payload: GearInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> GearResponse:
    item = _load(db, athlete_profile_id, gear_id)
    # Poids et résistance : gardés quand l'écran qui modifie l'objet ne les envoie pas.
    kept = {"load_kg", "band_level"} - payload.model_fields_set
    for key, value in payload.model_dump(exclude=kept).items():
        setattr(item, key, value)
    # Changement de type : un poids ou une résistance qui ne le concerne plus est oublié.
    for key, value in strength_load_fields(item.category, item.load_kg, item.band_level).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return _response(item)


@router.delete("/api/equipment/gear/{gear_id}", status_code=204)
def delete_gear(
    gear_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    db.delete(_load(db, athlete_profile_id, gear_id))
    db.commit()
    return Response(status_code=204)


def owned_by_category(db: Session, athlete_profile_id: UUID) -> dict[str, list[str]]:
    """Objets actifs par catégorie, chaussures de trail / route comprises."""

    owned: dict[str, list[str]] = {}
    for item in db.scalars(
        select(AthleteGear).where(AthleteGear.athlete_profile_id == athlete_profile_id, AthleteGear.active.is_(True))
    ):
        owned.setdefault(item.category, []).append(" ".join(part for part in (item.brand, item.name) if part))
    for shoe in db.scalars(
        select(Shoe).where(Shoe.athlete_profile_id == athlete_profile_id, Shoe.active.is_(True))
    ):
        label = " ".join(part for part in (shoe.brand, shoe.model) if part)
        category = shoe.category or "mixed"
        if category in {"trail", "mixed"}:
            owned.setdefault("trail_shoes", []).append(label)
        if category in {"road", "mixed"}:
            owned.setdefault("road_shoes", []).append(label)
    return owned


@router.get("/api/races/{race_id}/gear")
def get_race_gear(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    db: Session = Depends(get_db),
) -> RaceGearAnswer:
    """Matériel conseillé pour la course, coché quand l'athlète le possède."""

    from opencoach.api.race_weather import _position
    from opencoach.weather.race_weather import FORECAST_HORIZON_DAYS, RaceWeatherError, race_forecast

    race = load_race(repository, athlete_profile_id, race_id)
    today = date.today()
    plan = build_race_plan(race_plan_input(race, db=db, athlete_profile_id=athlete_profile_id), today=today)
    duration = plan.recommended_time_minutes or race.target_time_minutes or estimate_race_duration_minutes(
        RaceReadinessGoal(
            race_id=str(race.id), name=race.name, race_date=race.date,
            distance_km=race.distance_km, elevation_gain_m=race.elevation_gain_m,
        )
    )

    weather = None
    if str(race.status) == "planned" and 0 <= (race.date - today).days < FORECAST_HORIZON_DAYS:
        position, _ = _position(db, athlete_profile_id=athlete_profile_id, race_id=race_id, location_name=race.location or "")
        if position is not None:
            try:
                weather = race_forecast(
                    latitude=position[0], longitude=position[1], race_date=race.date,
                    duration_minutes=duration, start_time=race.start_time,
                )
            except RaceWeatherError:
                weather = None

    items = race_gear_checklist(
        RaceGearInput(
            race_date=race.date,
            race_type=str(race.race_type),
            distance_km=race.distance_km,
            elevation_gain_m=race.elevation_gain_m,
            duration_minutes=duration,
            start_time=race.start_time,
            weather=weather,
        ),
        owned_by_category(db, athlete_profile_id),
    )
    return {
        "duration_minutes": round(duration),
        "weather_used": weather is not None,
        "items": [
            {
                "category": item.category,
                "label": item.label,
                "level": item.level,
                "reason": item.reason,
                "often_mandatory": item.often_mandatory,
                "owned": list(item.owned),
            }
            for item in items
        ],
    }


@router.get("/api/equipment/watches/{watch_id}")
def get_watch_details(
    watch_id: str,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Fiche d'une montre : ses sorties dans OpenCoach, et ce que COROS en dit."""
    from opencoach.services.watch_details import watch_details

    details = watch_details(db, athlete_profile_id, watch_id)
    if details is None:
        raise HTTPException(status_code=404, detail="Montre introuvable.")
    return details


# Tailles habituelles de l'athlète, rangées sur son profil (pour commander ou s'inscrire).
SIZE_KEYS = ("shoe", "top", "bottom", "jacket", "gloves", "socks", "cap", "vest", "notes")


class SizesPayload(BaseModel):
    shoe: str | None = Field(default=None, max_length=20)
    top: str | None = Field(default=None, max_length=20)
    bottom: str | None = Field(default=None, max_length=20)
    jacket: str | None = Field(default=None, max_length=20)
    gloves: str | None = Field(default=None, max_length=20)
    socks: str | None = Field(default=None, max_length=20)
    cap: str | None = Field(default=None, max_length=20)
    vest: str | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=300)


def _profile(db: Session, athlete_profile_id: UUID):
    from opencoach.database.models import AthleteProfile

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profil introuvable.")
    return profile


@router.get("/api/equipment/sizes", response_model=SizesPayload)
def get_sizes(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SizesPayload:
    stored = _profile(db, athlete_profile_id).sizes or {}
    return SizesPayload(**{key: stored.get(key) for key in SIZE_KEYS})


@router.put("/api/equipment/sizes", response_model=SizesPayload)
def put_sizes(
    payload: SizesPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SizesPayload:
    profile = _profile(db, athlete_profile_id)
    cleaned = {key: value.strip() for key, value in payload.model_dump().items() if value and value.strip()}
    profile.sizes = cleaned or None
    db.commit()
    return SizesPayload(**cleaned)
