"""Achat de matériel : code-barres qui remplit le formulaire, factures gardées chiffrées."""

from datetime import date, datetime
from typing import Literal
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.api.pps import certificate_type, read_limited
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import BudgetEntry, EquipmentBarcode, PurchaseProof
from opencoach.database.session import get_db
from opencoach.integrations.product_barcode import ProductLookupUnavailable, find_product
from opencoach.security import SecretCipherError
from opencoach.services.budget import load_items
from opencoach.services.documents import cipher
from opencoach.services.nutrition_stock import normalize_barcode

router = APIRouter(tags=["equipment"])

Kind = Literal["shoe", "bike", "watch", "gear"]
MAX_PROOFS = 300


class BarcodeItem(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    # Vide : la fiche publique ne dit pas de quel type d'objet il s'agit.
    type: Kind | None
    brand: str | None = Field(default=None, max_length=80)
    name: str = Field(min_length=1, max_length=120)
    category: str | None = Field(default=None, max_length=40)
    size: str | None = Field(default=None, max_length=20)


class BarcodeLookup(BaseModel):
    barcode: str
    # mine : déjà enregistré par l'athlète ; public : trouvé dans une base ; unknown ; unavailable : bases muettes.
    source: Literal["mine", "public", "unknown", "unavailable"]
    item: BarcodeItem | None


def _barcode(code: str) -> str:
    barcode = normalize_barcode(code)
    if barcode is None or not barcode.isdigit() or not 8 <= len(barcode) <= 14:
        raise HTTPException(status_code=422, detail="Ce code-barres n’est pas lisible.")

    return barcode


def _known(db: Session, athlete_profile_id: UUID, barcode: str) -> EquipmentBarcode | None:
    return db.scalar(select(EquipmentBarcode).where(
        EquipmentBarcode.athlete_profile_id == athlete_profile_id, EquipmentBarcode.barcode == barcode,
    ))


@router.get("/api/equipment/barcode/{code}", response_model=BarcodeLookup)
def lookup_equipment_barcode(
    code: str,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> BarcodeLookup:
    barcode = _barcode(code)
    known = _known(db, athlete_profile_id, barcode)
    if known is not None:
        item = BarcodeItem(type=known.kind, brand=known.brand, name=known.name, category=known.category, size=known.size)
        return BarcodeLookup(barcode=barcode, source="mine", item=item)
    try:
        guess = find_product(barcode)
    except ProductLookupUnavailable:
        return BarcodeLookup(barcode=barcode, source="unavailable", item=None)
    if guess is None:
        return BarcodeLookup(barcode=barcode, source="unknown", item=None)
    item = BarcodeItem(type=guess.type, brand=guess.brand, name=guess.name, category=guess.category, size=guess.size)
    return BarcodeLookup(barcode=barcode, source="public", item=item)


class BarcodeRemember(BarcodeItem):
    type: Kind


@router.put("/api/equipment/barcode/{code}", status_code=204)
def remember_equipment_barcode(
    code: str,
    payload: BarcodeRemember,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    """Garde les champs relus par l'athlète : le prochain scan du même code les reprend."""

    barcode = _barcode(code)
    known = _known(db, athlete_profile_id, barcode)
    if known is None:
        known = EquipmentBarcode(athlete_profile_id=athlete_profile_id, barcode=barcode)
        db.add(known)
    known.kind = payload.type
    known.brand = payload.brand or None
    known.name = payload.name
    known.category = payload.category or None
    known.size = payload.size or None
    db.commit()


class PurchaseProofResponse(BaseModel):
    id: UUID
    kind: str
    ref_id: str
    # Nom actuel de l'objet, ou celui du jour de l'envoi s'il a été supprimé depuis.
    label: str
    deleted: bool
    purchased_on: date | None
    file_name: str
    content_type: str
    size_bytes: int
    uploaded_at: datetime


_COLUMNS = (
    PurchaseProof.id, PurchaseProof.kind, PurchaseProof.ref_id, PurchaseProof.label, PurchaseProof.purchased_on,
    PurchaseProof.file_name, PurchaseProof.content_type, PurchaseProof.size_bytes, PurchaseProof.uploaded_at,
)


def _proof_response(row, items) -> PurchaseProofResponse:
    item = items.get((row.kind, row.ref_id))
    return PurchaseProofResponse(
        id=row.id, kind=row.kind, ref_id=row.ref_id, label=item.name if item else row.label, deleted=item is None,
        purchased_on=row.purchased_on, file_name=row.file_name, content_type=row.content_type,
        size_bytes=row.size_bytes, uploaded_at=row.uploaded_at,
    )


@router.get("/api/equipment/proofs", response_model=list[PurchaseProofResponse])
def list_purchase_proofs(
    kind: Kind | None = Query(default=None),
    ref_id: str | None = Query(default=None, max_length=100),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[PurchaseProofResponse]:
    """Preuves d'achat, la plus récente d'abord ; celles d'un objet avec ``kind`` et ``ref_id``."""

    query = select(*_COLUMNS).where(PurchaseProof.athlete_profile_id == athlete_profile_id)
    if kind is not None:
        query = query.where(PurchaseProof.kind == kind)
    if ref_id is not None:
        query = query.where(PurchaseProof.ref_id == ref_id)
    rows = db.execute(query).all()
    if not rows:
        return []
    items = load_items(db, athlete_profile_id)
    rows = sorted(rows, key=lambda row: (row.purchased_on or row.uploaded_at.date(), row.uploaded_at), reverse=True)
    return [_proof_response(row, items) for row in rows]


def _store(
    db: Session, athlete_profile_id: UUID, *, kind: str, ref_id: str, purchased_on: date | None, file_name: str, data: bytes,
) -> PurchaseProofResponse:
    content_type = certificate_type(data)
    if content_type is None:
        raise HTTPException(status_code=415, detail="Envoie un PDF ou une image (PNG, JPEG, WebP).")
    items = load_items(db, athlete_profile_id)
    item = items.get((kind, ref_id))
    if item is None:
        raise HTTPException(status_code=404, detail="Matériel introuvable.")
    count = db.scalar(select(func.count()).select_from(PurchaseProof).where(PurchaseProof.athlete_profile_id == athlete_profile_id))
    if (count or 0) >= MAX_PROOFS:
        raise HTTPException(status_code=409, detail=f"{MAX_PROOFS} factures au plus : supprime les plus anciennes.")
    if purchased_on is None:
        # Facture ajoutée plus tard : la date du dernier achat noté dans Budget pour cet objet.
        purchased_on = db.scalar(select(func.max(BudgetEntry.purchased_on)).where(
            BudgetEntry.athlete_profile_id == athlete_profile_id, BudgetEntry.kind == kind, BudgetEntry.ref_id == ref_id,
        ))
    proof = PurchaseProof(
        athlete_profile_id=athlete_profile_id, kind=kind, ref_id=ref_id, label=item.name[:255], purchased_on=purchased_on,
        file_name=file_name.replace("/", "_").replace("\\", "_").strip() or "facture", content_type=content_type,
        size_bytes=len(data), data_encrypted=cipher().encrypt_bytes(data),
    )
    db.add(proof)
    db.commit()
    return _proof_response(proof, items)


@router.post("/api/equipment/proofs", response_model=PurchaseProofResponse, status_code=201)
async def add_purchase_proof(
    request: Request,
    kind: Kind = Query(),
    ref_id: str = Query(min_length=1, max_length=100),
    purchased_on: date | None = Query(default=None),
    file_name: str = Query(default="facture.pdf", max_length=255),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> PurchaseProofResponse:
    data = await read_limited(request)
    return await run_in_threadpool(
        _store, db, athlete_profile_id, kind=kind, ref_id=ref_id, purchased_on=purchased_on, file_name=file_name, data=data,
    )


def _load_proof(db: Session, athlete_profile_id: UUID, proof_id: UUID) -> PurchaseProof:
    proof = db.get(PurchaseProof, proof_id)
    if proof is None or proof.athlete_profile_id != athlete_profile_id:
        raise HTTPException(status_code=404, detail="Facture introuvable.")
    return proof


@router.get("/api/equipment/proofs/{proof_id}/file")
def get_purchase_proof_file(
    proof_id: UUID,
    download: bool = Query(default=False),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    proof = _load_proof(db, athlete_profile_id, proof_id)
    try:
        data = cipher().decrypt_bytes(proof.data_encrypted)
    except SecretCipherError as exc:
        raise HTTPException(status_code=500, detail="Fichier illisible : la clé de chiffrement a changé.") from exc
    disposition = "attachment" if download else "inline"
    return Response(
        content=data,
        media_type=proof.content_type,
        headers={
            "Content-Disposition": f"{disposition}; filename*=UTF-8''{quote(proof.file_name)}",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/api/equipment/proofs/{proof_id}", status_code=204)
def delete_purchase_proof(
    proof_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    db.delete(_load_proof(db, athlete_profile_id, proof_id))
    db.commit()
