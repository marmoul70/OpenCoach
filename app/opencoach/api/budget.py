"""Page Budget : dépenses centralisées, totaux annuels et péremptions."""

from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import BudgetEntry, NutritionProduct
from opencoach.database.session import get_db
from opencoach.services.budget import (
    CATEGORIES,
    BudgetError,
    BudgetItem,
    create_item,
    effective_date,
    expiring_entries,
    load_budget,
    load_items,
    undated_total,
    year_totals,
)
from opencoach.services.nutrition_stock import consumed_from, set_lot_servings

router = APIRouter(prefix="/api/budget", tags=["budget"])


class EntryFields(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    amount_eur: float | None = Field(default=None, ge=0, le=100_000)
    purchased_on: date | None = None
    expires_on: date | None = None
    notes: str | None = Field(default=None, max_length=300)
    finished: bool = False
    # Nutrition : portions achetées. Absent = inchangé.
    servings: float | None = Field(default=None, gt=0, le=2000)


class NewItem(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=120)
    brand: str | None = Field(default=None, max_length=80)
    # Type de chaussure, de vélo, de matériel ou de produit.
    category: str | None = Field(default=None, max_length=40)
    carbohydrates_g: float | None = Field(default=None, gt=0, le=200)
    # Matériel de renfo : poids ou résistance d'un élastique.
    load_kg: float | None = Field(default=None, gt=0, le=200)
    band_level: Literal["light", "medium", "strong", "extra"] | None = None


class EntryCreate(EntryFields):
    kind: Literal["shoe", "bike", "watch", "gear", "race", "nutrition", "other"]
    ref_id: str | None = Field(default=None, max_length=100)
    # Dépense libre (licence, kiné…).
    label: str | None = Field(default=None, max_length=255)
    new_item: NewItem | None = None


class EntryUpdate(EntryFields):
    label: str | None = Field(default=None, max_length=255)


def _check(fields: EntryFields, kind: str) -> None:
    if fields.expires_on is not None and kind != "nutrition":
        raise HTTPException(status_code=422, detail="La date d'expiration ne concerne que la nutrition.")
    if fields.servings is not None and kind != "nutrition":
        raise HTTPException(status_code=422, detail="Les portions ne concernent que la nutrition.")
    if fields.amount_eur is None and fields.expires_on is None and fields.servings is None:
        raise HTTPException(status_code=422, detail="Indique un tarif.")


def _entry_payload(entry: BudgetEntry, item: BudgetItem) -> dict:
    day = effective_date(entry, item)
    return {
        "id": str(entry.id),
        "amount_eur": None if entry.amount_cents is None else entry.amount_cents / 100,
        "purchased_on": entry.purchased_on.isoformat() if entry.purchased_on else None,
        "year": day.year if day else None,
        "expires_on": entry.expires_on.isoformat() if entry.expires_on else None,
        "finished": entry.finished,
        "notes": entry.notes,
        "servings": entry.servings,
        "servings_left": entry.servings_left,
    }


@router.get("")
def get_budget(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    today = date.today()
    items = load_budget(db, athlete_profile_id)
    order = list(CATEGORIES)
    items.sort(key=lambda item: (order.index(item.category), not item.active, item.name.lower()))
    return {
        "categories": [{"key": key, "label": label} for key, label in CATEGORIES.items()],
        "items": [
            {
                "kind": item.kind,
                "ref_id": item.ref_id,
                "category": item.category,
                "name": item.name,
                "detail": item.detail,
                "active": item.active,
                "deleted": item.deleted,
                "event_date": item.event_date.isoformat() if item.event_date else None,
                "total_eur": item.total_cents / 100,
                "cost_per_km": item.cost_per_km,
                "pack_servings": item.pack_servings,
                "entries": [_entry_payload(entry, item) for entry in item.entries],
            }
            for item in items
        ],
        "years": year_totals(items, today),
        "total_eur": sum(item.total_cents for item in items) / 100,
        "undated_eur": undated_total(items),
        "expiring": expiring_entries(items, today),
    }


@router.post("/entries", status_code=201)
def create_entry(
    payload: EntryCreate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Ajoute une dépense, et l'élément s'il est nouveau."""

    _check(payload, payload.kind)
    ref_id, label, category = payload.ref_id, payload.label, "other"
    if payload.kind == "other":
        if not label:
            raise HTTPException(status_code=422, detail="Donne un nom à cette dépense.")
        ref_id = None
    else:
        if payload.new_item is not None:
            try:
                ref_id = create_item(
                    db, athlete_profile_id, payload.kind, payload.new_item.model_dump(),
                )
            except BudgetError as exc:
                db.rollback()
                raise HTTPException(status_code=422, detail=str(exc)) from exc
        item = load_items(db, athlete_profile_id).get((payload.kind, ref_id or ""))
        if item is None:
            raise HTTPException(status_code=404, detail="Élément introuvable.")
        label, category = item.name, item.category

    entry = BudgetEntry(
        athlete_profile_id=athlete_profile_id,
        kind=payload.kind,
        ref_id=ref_id,
        label=label,
        category=category,
    )
    _apply(db, entry, payload)
    db.add(entry)
    if payload.kind == "nutrition" and payload.servings is not None:
        # Racheter un produit rangé le remet en service.
        db.get(NutritionProduct, UUID(ref_id)).active = True
    db.commit()
    return {"id": str(entry.id), "kind": entry.kind, "ref_id": ref_id, "name": label}


def _apply(db: Session, entry: BudgetEntry, fields: EntryFields) -> None:
    entry.amount_cents = None if fields.amount_eur is None else round(fields.amount_eur * 100)
    entry.purchased_on = fields.purchased_on
    if entry.expires_on != fields.expires_on:
        entry.expiry_notified = None
    entry.expires_on = fields.expires_on
    entry.notes = fields.notes or None
    was_finished = bool(entry.finished)
    entry.finished = fields.finished
    if "servings" in fields.model_fields_set:
        before = entry.servings
        set_lot_servings(entry, fields.servings)
        if was_finished and entry.servings != before and entry.servings_left:
            entry.finished = False
    if entry.servings is not None and entry.finished != was_finished:
        if entry.finished:
            entry.servings_left = 0.0
        elif not entry.servings_left:
            # « Il m'en reste » : tout sauf ce qui a été pris en séance.
            entry.servings_left = max(0.0, round(entry.servings - consumed_from(db, entry), 3))


def _load(db: Session, athlete_profile_id: UUID, entry_id: UUID) -> BudgetEntry:
    entry = db.get(BudgetEntry, entry_id)
    if entry is None or entry.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Dépense introuvable.")
    return entry


@router.put("/entries/{entry_id}")
def update_entry(
    entry_id: UUID,
    payload: EntryUpdate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    entry = _load(db, athlete_profile_id, entry_id)
    _check(payload, entry.kind)
    if entry.kind == "other" and payload.label:
        entry.label = payload.label
    _apply(db, entry, payload)
    db.commit()
    return {"id": str(entry.id)}


@router.delete("/entries/{entry_id}", status_code=204)
def delete_entry(
    entry_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    """Retire la dépense ; l'élément (chaussure, gel…) reste en place."""

    db.delete(_load(db, athlete_profile_id, entry_id))
    db.commit()
    return Response(status_code=204)
