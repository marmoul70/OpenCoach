"""Produits de ravitaillement de l'athlète : gels, compotes, poudre de boisson…

Avec leur stock (portions restantes), la lecture d'un code-barres et ce qui
a été pris pendant une séance.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile, NutritionConsumption, NutritionProduct
from opencoach.database.session import get_db
from opencoach.integrations.open_food_facts import fetch_product
from opencoach.planning.race_nutrition import PRODUCT_KINDS, NutritionProductInput
from opencoach.services.nutrition_stock import (
    FuelTarget,
    StockError,
    consumption_summary,
    load_consumption,
    merge_products,
    normalize_barcode,
    product_label,
    replace_consumption,
    resolve_target,
    same_product,
    set_stock,
    stock_by_product,
)

router = APIRouter(tags=["nutrition"])


class ProductInput(BaseModel):
    kind: str
    name: str = Field(min_length=1, max_length=120)
    brand: str | None = Field(default=None, max_length=80)
    carbohydrates_g: float = Field(gt=0, le=200)
    sodium_mg: float | None = Field(default=None, ge=0, le=3000)
    caffeine_mg: float | None = Field(default=None, ge=0, le=500)
    serving_volume_ml: float | None = Field(default=None, gt=0, le=2000)
    barcode: str | None = Field(default=None, max_length=32)
    pack_servings: float | None = Field(default=None, gt=0, le=1000)
    pack_weight_g: float | None = Field(default=None, gt=0, le=50_000)
    serving_weight_g: float | None = Field(default=None, gt=0, le=1000)
    active: bool = True

    @field_validator("kind")
    @classmethod
    def _known_kind(cls, value: str) -> str:
        if value not in PRODUCT_KINDS:
            raise ValueError("Type de produit inconnu.")
        return value

    @field_validator("barcode")
    @classmethod
    def _clean_barcode(cls, value: str | None) -> str | None:
        return normalize_barcode(value)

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
    barcode: str | None
    pack_servings: float | None
    pack_weight_g: float | None
    serving_weight_g: float | None
    # Déduit du poids pour une poudre.
    servings_per_pack: float | None
    # Portions restantes ; None : jamais compté.
    stock: float | None
    active: bool


class StockInput(BaseModel):
    servings: float = Field(ge=0, le=2000)


class MergeInput(BaseModel):
    duplicate_id: UUID


class ConsumedItem(BaseModel):
    product_id: UUID
    servings: float = Field(ge=0, le=100)


class ConsumptionInput(BaseModel):
    items: list[ConsumedItem] = Field(max_length=50)


def _response(item: NutritionProduct, stock: dict[str, float]) -> ProductResponse:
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
        barcode=item.barcode,
        pack_servings=item.pack_servings,
        pack_weight_g=item.pack_weight_g,
        serving_weight_g=item.serving_weight_g,
        servings_per_pack=item.servings_per_pack,
        stock=stock.get(str(item.id)),
        active=item.active,
    )


def _one(db: Session, item: NutritionProduct) -> ProductResponse:
    return _response(item, stock_by_product(db, item.athlete_profile_id))


def _by_barcode(db: Session, athlete_profile_id: UUID, barcode: str) -> NutritionProduct | None:
    return db.scalars(
        select(NutritionProduct)
        .where(NutritionProduct.athlete_profile_id == athlete_profile_id, NutritionProduct.barcode == barcode)
        .order_by(NutritionProduct.active.desc())
    ).first()


def _check_barcode(db: Session, athlete_profile_id: UUID, barcode: str | None, product_id: UUID | None = None) -> None:
    other = _by_barcode(db, athlete_profile_id, barcode) if barcode else None
    if other is not None and other.id != product_id:
        raise HTTPException(status_code=409, detail=f"Ce code-barres est déjà celui de {product_label(other)}.")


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
            product_id=str(item.id),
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
    stock = stock_by_product(db, athlete_profile_id)
    return [_response(item, stock) for item in items]


@router.post("/api/nutrition/products", response_model=ProductResponse, status_code=201)
def create_product(
    payload: ProductInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProductResponse:
    _check_barcode(db, athlete_profile_id, payload.barcode)
    item = NutritionProduct(athlete_profile_id=athlete_profile_id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return _one(db, item)


@router.put("/api/nutrition/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: UUID,
    payload: ProductInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProductResponse:
    item = _load(db, athlete_profile_id, product_id)
    _check_barcode(db, athlete_profile_id, payload.barcode, item.id)
    # Champs absents (application pas encore à jour) : laissés tels quels.
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return _one(db, item)


@router.delete("/api/nutrition/products/{product_id}", status_code=204)
def delete_product(
    product_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    db.delete(_load(db, athlete_profile_id, product_id))
    db.commit()
    return Response(status_code=204)


@router.get("/api/nutrition/barcode/{code}")
def lookup_barcode(
    code: str,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Produit déjà enregistré avec ce code, sinon une fiche à compléter."""

    barcode = normalize_barcode(code)
    if barcode is None or not 8 <= len(barcode) <= 14:
        raise HTTPException(status_code=422, detail="Ce code-barres n’est pas lisible.")
    item = _by_barcode(db, athlete_profile_id, barcode)
    return {
        "barcode": barcode,
        "product": _one(db, item) if item is not None else None,
        "suggestion": None if item is not None else fetch_product(barcode),
    }


@router.post("/api/nutrition/products/{product_id}/stock", response_model=ProductResponse)
def correct_stock(
    product_id: UUID,
    payload: StockInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProductResponse:
    """« Il m'en reste N », sans toucher aux dépenses."""

    item = _load(db, athlete_profile_id, product_id)
    set_stock(db, item, payload.servings)
    db.commit()
    return _one(db, item)


@router.post("/api/nutrition/products/{product_id}/merge", response_model=ProductResponse)
def merge_duplicate(
    product_id: UUID,
    payload: MergeInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> ProductResponse:
    """Réunit deux fiches du même produit ; tous les achats sont gardés."""

    keep = _load(db, athlete_profile_id, product_id)
    duplicate = _load(db, athlete_profile_id, payload.duplicate_id)
    if keep.id == duplicate.id or not same_product(keep, duplicate):
        raise HTTPException(status_code=422, detail="Ces deux produits ne sont pas les mêmes.")
    merge_products(db, keep, duplicate)
    db.commit()
    return _one(db, keep)


def _target(db: Session, athlete_profile_id: UUID, session_id: UUID | None, activity_id: UUID | None) -> FuelTarget:
    try:
        return resolve_target(db, athlete_profile_id, session_id=session_id, activity_id=activity_id)
    except StockError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


def _consumption(db: Session, target: FuelTarget) -> dict:
    rows: list[NutritionConsumption] = load_consumption(db, target)
    profile = db.get(AthleteProfile, target.athlete_profile_id)
    return {
        **consumption_summary(target, rows),
        "target_per_hour": profile.carbohydrates_per_hour if profile else None,
    }


@router.get("/api/nutrition/consumption")
def get_consumption(
    session_id: UUID | None = None,
    activity_id: UUID | None = None,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    return _consumption(db, _target(db, athlete_profile_id, session_id, activity_id))


@router.put("/api/nutrition/consumption")
def save_consumption(
    payload: ConsumptionInput,
    session_id: UUID | None = None,
    activity_id: UUID | None = None,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Liste complète de ce qui a été pris ; le stock suit."""

    target = _target(db, athlete_profile_id, session_id, activity_id)
    try:
        replace_consumption(db, target, {item.product_id: item.servings for item in payload.items})
    except StockError as exc:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    db.commit()
    return _consumption(db, target)
