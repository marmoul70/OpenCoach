"""Stock de nutrition : portions restantes par achat, et ce qui est consommé.

Chaque achat compté (``BudgetEntry.servings``) est un lot. Une prise vide
d'abord le lot qui périme le plus tôt ; l'argent dépensé, lui, ne bouge
jamais. Les fonctions ne committent pas.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from datetime import date
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from opencoach.database.models import (
    Activity,
    BudgetEntry,
    NutritionConsumption,
    NutritionProduct,
    TrainingSession,
)

_EPSILON = 0.001
# En dessous, un apport « par heure » ne veut rien dire.
_MIN_SECONDS_FOR_RATE = 30 * 60


class StockError(ValueError):
    """Demande impossible (produit ou séance inconnus)."""


def product_label(product: NutritionProduct) -> str:
    return " ".join(part for part in (product.brand, product.name) if part)


def normalize_barcode(code: str | None) -> str | None:
    """Chiffres seuls ; un code américain à 12 chiffres devient un EAN-13."""

    if code is None:
        return None
    digits = "".join(character for character in code if character.isdigit())
    if not digits:
        return None
    return f"0{digits}" if len(digits) == 12 else digits


def _lots(db: Session, athlete_profile_id: UUID, product_id: UUID | None = None) -> list[BudgetEntry]:
    """Achats de nutrition, le premier à périmer devant."""

    query = select(BudgetEntry).where(
        BudgetEntry.athlete_profile_id == athlete_profile_id,
        BudgetEntry.kind == "nutrition",
        BudgetEntry.ref_id.is_not(None),
    )
    if product_id is not None:
        query = query.where(BudgetEntry.ref_id == str(product_id))
    return sorted(db.scalars(query), key=lambda lot: (
        lot.expires_on or date.max, lot.purchased_on or date.min, lot.created_at,
    ))


def _is_open(lot: BudgetEntry) -> bool:
    return not lot.finished and (lot.servings_left or 0) > _EPSILON


def stock_by_product(db: Session, athlete_profile_id: UUID) -> dict[str, float]:
    """Portions restantes ; un produit jamais compté est absent."""

    stock: dict[str, float] = {}
    for lot in _lots(db, athlete_profile_id):
        if lot.servings is not None:
            left = lot.servings_left if _is_open(lot) else 0.0
            stock[lot.ref_id] = round(stock.get(lot.ref_id, 0.0) + (left or 0.0), 2)
    return stock


def set_lot_servings(lot: BudgetEntry, servings: float | None) -> None:
    """Change la quantité achetée en gardant ce qui a déjà été pris."""

    if servings is None:
        lot.servings = lot.servings_left = None
        return
    if lot.servings is not None and abs(servings - lot.servings) < _EPSILON:
        return
    used = 0.0 if lot.servings is None else lot.servings - (lot.servings_left or 0.0)
    lot.servings = servings
    lot.servings_left = round(max(0.0, servings - used), 3)


def draw(db: Session, athlete_profile_id: UUID, product_id: UUID, servings: float) -> list[dict]:
    """Retire des portions du stock ; s'arrête à zéro s'il n'y en a pas assez."""

    allocations: list[dict] = []
    remaining = servings
    for lot in _lots(db, athlete_profile_id, product_id):
        if remaining <= _EPSILON:
            break
        if not _is_open(lot):
            continue
        taken = min(remaining, lot.servings_left)
        lot.servings_left = round(lot.servings_left - taken, 3)
        remaining -= taken
        # Boîte vide : plus d'alerte de péremption.
        if lot.servings_left <= _EPSILON:
            lot.servings_left = 0.0
            lot.finished = True
        allocations.append({"entry_id": str(lot.id), "servings": round(taken, 3)})
    db.flush()
    return allocations


def give_back(db: Session, athlete_profile_id: UUID, allocations: list[dict]) -> None:
    for allocation in allocations:
        lot = db.get(BudgetEntry, UUID(allocation["entry_id"]))
        if lot is None or lot.athlete_profile_id != athlete_profile_id or lot.servings is None:
            continue
        lot.servings_left = round((lot.servings_left or 0.0) + allocation["servings"], 3)
        lot.finished = False
    db.flush()


def consumed_from(db: Session, lot: BudgetEntry) -> float:
    rows = db.scalars(select(NutritionConsumption).where(
        NutritionConsumption.athlete_profile_id == lot.athlete_profile_id
    ))
    return sum(
        allocation["servings"]
        for row in rows for allocation in row.allocations
        if allocation["entry_id"] == str(lot.id)
    )


def set_stock(db: Session, product: NutritionProduct, servings: float) -> None:
    """« Il m'en reste N » : corrige le compte sans toucher aux dépenses."""

    lots = _lots(db, product.athlete_profile_id, product.id)
    difference = servings - sum(lot.servings_left for lot in lots if _is_open(lot))
    if difference < -_EPSILON:
        draw(db, product.athlete_profile_id, product.id, -difference)
        return
    if abs(difference) <= _EPSILON and any(lot.servings is not None for lot in lots):
        return

    recent = sorted(lots, key=lambda lot: (lot.purchased_on or date.min, lot.created_at), reverse=True)
    # Lot en cours de préférence, puis un achat d'avant le comptage.
    lot = (
        next((item for item in recent if not item.finished and item.servings is not None), None)
        or next((item for item in recent if not item.finished), None)
        or next((item for item in recent if item.servings is not None), None)
    )
    if lot is None:
        lot = BudgetEntry(
            athlete_profile_id=product.athlete_profile_id, kind="nutrition",
            ref_id=str(product.id), label=product_label(product), category="nutrition",
        )
        db.add(lot)
    lot.servings_left = round((lot.servings_left or 0.0) + difference, 3)
    if lot.servings is None:
        lot.servings = max(lot.servings_left, product.servings_per_pack or 0.0)
    lot.servings = max(lot.servings, lot.servings_left)
    lot.finished = lot.servings_left <= _EPSILON
    db.flush()


def same_product(first: NutritionProduct, second: NutritionProduct) -> bool:
    def key(product: NutritionProduct) -> tuple[str, str]:
        text = unicodedata.normalize("NFD", product_label(product).lower())
        return product.kind, "".join(character for character in text if character.isalnum())

    return key(first) == key(second)


def merge_products(db: Session, keep: NutritionProduct, duplicate: NutritionProduct) -> None:
    """Réunit deux fiches : achats, stock et prises passent sur la première."""

    for lot in _lots(db, keep.athlete_profile_id, duplicate.id):
        lot.ref_id = str(keep.id)
        lot.label = product_label(keep)
    for row in db.scalars(select(NutritionConsumption).where(
        NutritionConsumption.athlete_profile_id == keep.athlete_profile_id,
        NutritionConsumption.product_id == duplicate.id,
    )):
        row.product_id = keep.id
    for field in (
        "barcode", "sodium_mg", "caffeine_mg", "serving_volume_ml",
        "pack_servings", "pack_weight_g", "serving_weight_g",
    ):
        if getattr(keep, field) is None:
            setattr(keep, field, getattr(duplicate, field))
    keep.active = keep.active or duplicate.active
    db.delete(duplicate)
    db.flush()


@dataclass(frozen=True, slots=True)
class FuelTarget:
    """Séance et sortie associée : une seule et même prise."""

    athlete_profile_id: UUID
    session: TrainingSession | None
    activity: Activity | None

    @property
    def day(self) -> date:
        if self.activity is not None:
            return (self.activity.start_at_local or self.activity.start_at).date()
        return self.session.date

    @property
    def duration_seconds(self) -> int | None:
        if self.activity is not None:
            return self.activity.moving_time_seconds or self.activity.elapsed_time_seconds
        return self.session.duration_minutes * 60 if self.session.duration_minutes else None


def resolve_target(
    db: Session, athlete_profile_id: UUID, *,
    session_id: UUID | None, activity_id: UUID | None,
) -> FuelTarget:
    session = activity = None
    if session_id is not None:
        session = db.get(TrainingSession, session_id)
        if session is None or session.athlete_profile_id != athlete_profile_id:
            raise StockError("Séance introuvable.")
        activity_id = session.activity_id
    if activity_id is not None:
        activity = db.get(Activity, activity_id)
        if activity is None or activity.athlete_profile_id != athlete_profile_id:
            raise StockError("Sortie introuvable.")
        if session is None:
            session = db.scalars(select(TrainingSession).where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.activity_id == activity_id,
            )).first()
    if session is None and activity is None:
        raise StockError("Séance ou sortie à préciser.")
    return FuelTarget(athlete_profile_id, session, activity)


def load_consumption(db: Session, target: FuelTarget) -> list[NutritionConsumption]:
    links = []
    if target.session is not None:
        links.append(NutritionConsumption.training_session_id == target.session.id)
    if target.activity is not None:
        links.append(NutritionConsumption.activity_id == target.activity.id)
    return list(db.scalars(
        select(NutritionConsumption)
        .where(NutritionConsumption.athlete_profile_id == target.athlete_profile_id, or_(*links))
        .order_by(NutritionConsumption.created_at, NutritionConsumption.label)
    ))


def replace_consumption(db: Session, target: FuelTarget, wanted: dict[UUID, float]) -> None:
    """Enregistre la liste complète : ce qui change est rendu puis repris."""

    missing = {product_id: servings for product_id, servings in wanted.items() if servings > 0}
    for row in load_consumption(db, target):
        if abs(missing.get(row.product_id, 0.0) - row.servings) < _EPSILON:
            del missing[row.product_id]
            continue
        give_back(db, target.athlete_profile_id, row.allocations)
        db.delete(row)
    for product_id, servings in missing.items():
        product = db.get(NutritionProduct, product_id)
        if product is None or product.athlete_profile_id != target.athlete_profile_id:
            raise StockError("Produit introuvable.")
        db.add(NutritionConsumption(
            athlete_profile_id=target.athlete_profile_id,
            product_id=product_id,
            training_session_id=target.session.id if target.session else None,
            activity_id=target.activity.id if target.activity else None,
            consumed_on=target.day,
            label=product_label(product),
            servings=servings,
            carbohydrates_g=product.carbohydrates_g,
            sodium_mg=product.sodium_mg,
            allocations=draw(db, target.athlete_profile_id, product_id, servings),
        ))
    db.flush()


def consumption_summary(target: FuelTarget, rows: list[NutritionConsumption]) -> dict:
    carbs = sum(row.carbohydrates_g * row.servings for row in rows)
    sodium = sum((row.sodium_mg or 0.0) * row.servings for row in rows)
    seconds = target.duration_seconds
    hours = seconds / 3600 if seconds and seconds >= _MIN_SECONDS_FOR_RATE else None
    return {
        "items": [
            {
                "product_id": str(row.product_id),
                "label": row.label,
                "servings": row.servings,
                "carbohydrates_g": round(row.carbohydrates_g * row.servings),
            }
            for row in rows
        ],
        "carbohydrates_g": round(carbs),
        "sodium_mg": round(sodium),
        "carbohydrates_per_hour": round(carbs / hours) if hours else None,
    }
