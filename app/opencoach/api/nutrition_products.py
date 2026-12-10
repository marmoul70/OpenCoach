"""Produits de ravitaillement de l'athlète : gels, compotes, poudre de boisson…"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import NutritionProduct
from opencoach.database.session import get_db
from opencoach.planning.race_nutrition import PRODUCT_KINDS, NutritionProductInput

router = APIRouter(tags=["nutrition"])


class ProductInput(BaseModel):
    kind: str
    name: str = Field(min_length=1, max_length=120)
    brand: str | None = Field(default=None, max_length=80)
    carbohydrates_g: float = Field(gt=0, le=200)
    sodium_mg: float | None = Field(default=None, ge=0, le=3000)
    caffeine_mg: float | None = Field(default=None, ge=0, le=500)
    serving_volume_ml: float | None = Field(default=None, gt=0, le=2000)
    active: bool = True

    @field_validator("kind")
    @classmethod
    def _known_kind(cls, value: str) -> str:
        if value not in PRODUCT_KINDS:
            raise ValueError("Type de produit inconnu.")
        return value

    @field_validator("name", "brand")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class ProductResponse(BaseModel):
    id: UUID
    kind: str
    kind_label: str
    name: str
    brand: str | None
    carbohydrates_g: float
    sodium_mg: float | None
    caffeine_mg: float | None
    serving_volume_ml: float | None
    active: bool


def _response(item: NutritionProduct) -> ProductResponse:
    return ProductResponse(
        id=item.id,
        kind=item.kind,
        kind_label=PRODUCT_KINDS.get(item.kind, item.kind),
        name=item.name,
        brand=item.brand,
        carbohydrates_g=item.carbohydrates_g,
        sodium_mg=item.sodium_mg,
        caffeine_mg=item.caffeine_mg,
        serving_volume_ml=item.serving_volume_ml,
        active=item.active,
    )


def _load(db: Session, athlete_profile_id: UUID, product_id: UUID) -> NutritionProduct:
    item = db.get(NutritionProduct, product_id)
    if item is None or item.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Produit introuvable.")
    return item


def load_nutrition_products(db: Session, athlete_profile_id: UUID) -> tuple[NutritionProductInput, ...]:
    """Produits actifs, pour le calcul des quantités d'une course."""

    return tuple(
        NutritionProductInput(
            kind=item.kind,
            name=" ".join(part for part in (item.brand, item.name) if part),
            carbohydrates_g=item.carbohydrates_g,
            sodium_mg=item.sodium_mg,
            caffeine_mg=item.caffeine_mg,
            serving_volume_ml=item.serving_volume_ml,
        )
        for item in db.scalars(
            select(NutritionProduct)
            .where(NutritionProduct.athlete_profile_id == athlete_profile_id, NutritionProduct.active.is_(True))
            .order_by(NutritionProduct.kind, NutritionProduct.name)
        )
    )


@router.get("/api/nutrition/products/kinds")
def get_product_kinds() -> list[dict[str, str]]:
    return [{"key": key, "label": label} for key, label in PRODUCT_KINDS.items()]


@router.get("/api/nutrition/products", response_model=list[ProductResponse])
def list_products(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    items = db.scalars(
        select(NutritionProduct)
        .where(NutritionProduct.athlete_profile_id == athlete_profile_id)
        .order_by(NutritionProduct.kind, NutritionProduct.name)
    ).all()
    return [_response(item) for item in items]


@router.post("/api/nutrition/products", response_model=ProductResponse, status_code=201)
def create_product(
    payload: ProductInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProductResponse:
    item = NutritionProduct(athlete_profile_id=athlete_profile_id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return _response(item)


@router.put("/api/nutrition/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: UUID,
    payload: ProductInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProductResponse:
    item = _load(db, athlete_profile_id, product_id)
    for key, value in payload.model_dump().items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return _response(item)


@router.delete("/api/nutrition/products/{product_id}", status_code=204)
def delete_product(
    product_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    db.delete(_load(db, athlete_profile_id, product_id))
    db.commit()
    return Response(status_code=204)
