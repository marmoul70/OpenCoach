"""Mes documents : pièce d'identité, licence, personne à prévenir (chiffrés en base)."""

from datetime import date, datetime, timezone
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.api.pps import MAX_CERTIFICATE_BYTES, certificate_type
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteDocument, AthleteDocumentFile
from opencoach.database.session import get_db
from opencoach.planning.documents import FILE_SIDES, IDENTITY_TYPES, KINDS, clean_fields, document_label, expiry_status
from opencoach.security import SecretCipherError
from opencoach.services.documents import athlete_document, cipher, read_fields, write_fields
from opencoach.services.pps import paris_today

router = APIRouter(prefix="/api/documents", tags=["documents"])


class DocumentFileInfo(BaseModel):
    side: str
    file_name: str
    content_type: str
    size_bytes: int


class DocumentResponse(BaseModel):
    kind: str
    label: str
    fields: dict[str, str]
    expires_on: date | None
    status: str
    files: list[DocumentFileInfo]


class DocumentsResponse(BaseModel):
    identity: DocumentResponse | None
    licence: DocumentResponse | None
    emergency: DocumentResponse | None
    identity_types: dict[str, str]


class DocumentUpdate(BaseModel):
    fields: dict[str, str | None] = {}
    expires_on: date | None = None


def _kind(kind: str) -> str:
    if kind not in KINDS:
        raise HTTPException(status_code=404, detail="Document inconnu.")
    return kind


def _response(db: Session, document: AthleteDocument) -> DocumentResponse:
    try:
        fields = read_fields(document)
    except SecretCipherError as exc:
        raise HTTPException(status_code=500, detail="Document illisible : la clé de chiffrement a changé.") from exc
    files = db.execute(
        select(AthleteDocumentFile.side, AthleteDocumentFile.file_name, AthleteDocumentFile.content_type, AthleteDocumentFile.size_bytes)
        .where(AthleteDocumentFile.document_id == document.id)
        .order_by(AthleteDocumentFile.side.desc())
    ).all()
    return DocumentResponse(
        kind=document.kind,
        label=document_label(document.kind, fields),
        fields=fields,
        expires_on=document.expires_on,
        status=expiry_status(document.expires_on, paris_today()) if document.kind != "emergency" else "unknown",
        files=[DocumentFileInfo(side=row.side, file_name=row.file_name, content_type=row.content_type, size_bytes=row.size_bytes) for row in files],
    )


@router.get("", response_model=DocumentsResponse)
def get_documents(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> DocumentsResponse:
    found = {doc.kind: doc for doc in db.scalars(select(AthleteDocument).where(AthleteDocument.athlete_profile_id == athlete_profile_id))}
    return DocumentsResponse(
        identity=_response(db, found["identity"]) if "identity" in found else None,
        licence=_response(db, found["licence"]) if "licence" in found else None,
        emergency=_response(db, found["emergency"]) if "emergency" in found else None,
        identity_types=IDENTITY_TYPES,
    )


@router.put("/{kind}", response_model=DocumentResponse)
def put_document(
    kind: str,
    payload: DocumentUpdate,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    _kind(kind)
    try:
        fields = clean_fields(kind, payload.fields)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if not fields:
        raise HTTPException(status_code=422, detail="Remplis au moins un champ.")
    if kind == "emergency" and not (fields.get("name") and fields.get("phone")):
        raise HTTPException(status_code=422, detail="Donne au moins un nom et un téléphone.")
    document = athlete_document(db, athlete_profile_id, kind)
    if document is None:
        document = AthleteDocument(athlete_profile_id=athlete_profile_id, kind=kind)
        db.add(document)
    expires_on = payload.expires_on if kind != "emergency" else None
    if document.expires_on != expires_on:
        document.alerts_sent = None
    document.expires_on = expires_on
    write_fields(document, fields)
    document.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(document)
    return _response(db, document)


@router.delete("/{kind}", status_code=204)
def delete_document(
    kind: str,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    _kind(kind)
    document = athlete_document(db, athlete_profile_id, kind)
    if document is not None:
        for file in db.scalars(select(AthleteDocumentFile).where(AthleteDocumentFile.document_id == document.id)):
            db.delete(file)
        db.delete(document)
        db.commit()


def _side(kind: str, side: str) -> None:
    if side not in FILE_SIDES[_kind(kind)]:
        raise HTTPException(status_code=404, detail="Fichier inconnu.")


@router.put("/{kind}/files/{side}", response_model=DocumentFileInfo)
async def put_document_file(
    kind: str,
    side: str,
    request: Request,
    file_name: str = Query(default="document.pdf", max_length=255),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> DocumentFileInfo:
    _side(kind, side)
    document = athlete_document(db, athlete_profile_id, kind)
    data = await request.body()
    if len(data) > MAX_CERTIFICATE_BYTES:
        raise HTTPException(status_code=413, detail="Fichier trop lourd (8 Mo au plus).")
    content_type = certificate_type(data)
    if content_type is None:
        raise HTTPException(status_code=415, detail="Envoie un PDF ou une image (PNG, JPEG, WebP).")
    name = file_name.replace("/", "_").replace("\\", "_").strip() or "document"
    if document is None:
        # La photo peut venir avant les informations : document créé vide, à compléter.
        document = AthleteDocument(athlete_profile_id=athlete_profile_id, kind=kind)
        db.add(document)
        write_fields(document, {"doc_type": "id_card"} if kind == "identity" else {})
        db.flush()
    file = db.scalar(select(AthleteDocumentFile).where(AthleteDocumentFile.document_id == document.id, AthleteDocumentFile.side == side))
    if file is None:
        file = AthleteDocumentFile(document_id=document.id, side=side)
        db.add(file)
    file.file_name = name
    file.content_type = content_type
    file.size_bytes = len(data)
    file.data_encrypted = cipher().encrypt_bytes(data)
    file.uploaded_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    return DocumentFileInfo(side=side, file_name=name, content_type=content_type, size_bytes=len(data))


def _file(db: Session, athlete_profile_id: UUID, kind: str, side: str) -> AthleteDocumentFile:
    _side(kind, side)
    document = athlete_document(db, athlete_profile_id, kind)
    file = None if document is None else db.scalar(
        select(AthleteDocumentFile).where(AthleteDocumentFile.document_id == document.id, AthleteDocumentFile.side == side)
    )
    if file is None:
        raise HTTPException(status_code=404, detail="Aucun fichier.")
    return file


@router.get("/{kind}/files/{side}")
def get_document_file(
    kind: str,
    side: str,
    download: bool = Query(default=False),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    file = _file(db, athlete_profile_id, kind, side)
    try:
        data = cipher().decrypt_bytes(file.data_encrypted)
    except SecretCipherError as exc:
        raise HTTPException(status_code=500, detail="Fichier illisible : la clé de chiffrement a changé.") from exc
    disposition = "attachment" if download else "inline"
    return Response(
        content=data,
        media_type=file.content_type,
        headers={
            "Content-Disposition": f"{disposition}; filename*=UTF-8''{quote(file.file_name)}",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{kind}/files/{side}", status_code=204)
def delete_document_file(
    kind: str,
    side: str,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    try:
        file = _file(db, athlete_profile_id, kind, side)
    except HTTPException as exc:
        if exc.status_code == 404:
            return
        raise
    db.delete(file)
    db.commit()
