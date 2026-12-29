"""Profil sportif → PPS : numéro, date de délivrance, validité."""

from datetime import date, datetime, timezone
from uuid import UUID

from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile, BudgetEntry, PpsCertificate
from opencoach.database.session import get_db
from opencoach.planning.pps import PPS_PRICE_CENTS, PPS_URL
from opencoach.services.pps import paris_today, state_for

router = APIRouter(prefix="/api/profile/pps", tags=["profile"])


class PpsRace(BaseModel):
    id: str
    name: str
    date: date


class CertificateInfo(BaseModel):
    file_name: str
    content_type: str
    size_bytes: int


class PpsResponse(BaseModel):
    number: str | None
    issued_on: date
    expires_on: date
    days_left: int
    status: str
    uncovered_races: list[PpsRace]
    renew_url: str = PPS_URL
    certificate: CertificateInfo | None = None


class PpsInput(BaseModel):
    number: str | None = Field(default=None, max_length=40)
    issued_on: date
    # Nouveau PPS (5 € ajoutés à Budget) plutôt qu'une correction de date.
    renewal: bool = False


PPS_EXPENSE_LABEL = "PPS (Pass Prévention Santé)"


def _expense_on(db: Session, athlete_profile_id: UUID, day: date) -> BudgetEntry | None:
    return db.scalars(
        select(BudgetEntry).where(
            BudgetEntry.athlete_profile_id == athlete_profile_id,
            BudgetEntry.kind == "other",
            BudgetEntry.label == PPS_EXPENSE_LABEL,
            BudgetEntry.purchased_on == day,
        )
    ).first()


def _record_expense(db: Session, profile: AthleteProfile, previous: date | None, issued_on: date, renewal: bool) -> None:
    """Un PPS acheté = 5 € dans Budget ; corriger la date déplace la dépense."""

    if previous == issued_on or _expense_on(db, profile.id, issued_on) is not None:
        return
    if previous is not None and not renewal:
        expense = _expense_on(db, profile.id, previous)
        if expense is not None:
            expense.purchased_on = issued_on
        return
    db.add(BudgetEntry(
        athlete_profile_id=profile.id,
        kind="other",
        ref_id=None,
        label=PPS_EXPENSE_LABEL,
        category="races",
        amount_cents=PPS_PRICE_CENTS,
        purchased_on=issued_on,
    ))


def _profile(db: Session, athlete_profile_id: UUID) -> AthleteProfile:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profil introuvable.")
    return profile


MAX_CERTIFICATE_BYTES = 8 * 1024 * 1024
TOO_HEAVY = "Fichier trop lourd (8 Mo au plus)."


async def read_limited(request: Request, max_bytes: int = MAX_CERTIFICATE_BYTES) -> bytes:
    """Lit le corps envoyé en s'arrêtant dès qu'il dépasse la limite (jamais 100 Mo en mémoire)."""

    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > max_bytes:
        raise HTTPException(status_code=413, detail=TOO_HEAVY)
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > max_bytes:
            raise HTTPException(status_code=413, detail=TOO_HEAVY)
    return bytes(data)
# Le type se lit dans les premiers octets, jamais dans le nom ni l'en-tête envoyés.
_SIGNATURES = (
    (b"%PDF-", "application/pdf"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"\xff\xd8\xff", "image/jpeg"),
)


def certificate_type(data: bytes) -> str | None:
    for signature, content_type in _SIGNATURES:
        if data.startswith(signature):
            return content_type
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def _certificate_info(db: Session, athlete_profile_id: UUID) -> CertificateInfo | None:
    row = db.execute(
        select(PpsCertificate.file_name, PpsCertificate.content_type, PpsCertificate.size_bytes)
        .where(PpsCertificate.athlete_profile_id == athlete_profile_id)
    ).first()
    return CertificateInfo(file_name=row.file_name, content_type=row.content_type, size_bytes=row.size_bytes) if row else None


def _response(db: Session, profile: AthleteProfile) -> PpsResponse | None:
    state = state_for(db, profile, paris_today())
    if state is None:
        return None
    return PpsResponse(
        number=profile.pps_number,
        issued_on=profile.pps_issued_on,
        expires_on=state.expires_on,
        days_left=state.days_left,
        status=state.status,
        uncovered_races=[PpsRace(id=race.id, name=race.name, date=race.date) for race in state.uncovered],
        certificate=_certificate_info(db, profile.id),
    )


@router.get("", response_model=PpsResponse | None)
def get_pps(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> PpsResponse | None:
    return _response(db, _profile(db, athlete_profile_id))


@router.put("", response_model=PpsResponse)
def put_pps(
    payload: PpsInput,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> PpsResponse:
    if payload.issued_on > paris_today():
        raise HTTPException(status_code=422, detail="La date de délivrance ne peut pas être dans le futur.")
    profile = _profile(db, athlete_profile_id)
    previous = profile.pps_issued_on
    _record_expense(db, profile, previous, payload.issued_on, payload.renewal)
    if previous != payload.issued_on:
        profile.pps_alerts_sent = None
    profile.pps_issued_on = payload.issued_on
    profile.pps_number = (payload.number or "").strip() or None
    db.commit()
    response = _response(db, profile)
    assert response is not None
    return response


@router.delete("", status_code=204)
def delete_pps(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    profile = _profile(db, athlete_profile_id)
    profile.pps_number = None
    profile.pps_issued_on = None
    profile.pps_alerts_sent = None
    certificate = db.get(PpsCertificate, profile.id)
    if certificate is not None:
        db.delete(certificate)
    db.commit()


@router.put("/certificate", response_model=CertificateInfo)
async def put_certificate(
    request: Request,
    file_name: str = Query(default="certificat-pps.pdf", max_length=255),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> CertificateInfo:
    """Certificat envoyé brut (PDF, PNG, JPEG ou WebP, 8 Mo au plus)."""

    profile = _profile(db, athlete_profile_id)
    if profile.pps_issued_on is None:
        raise HTTPException(status_code=409, detail="Ajoute d'abord ton PPS.")
    data = await read_limited(request)
    content_type = certificate_type(data)
    if content_type is None:
        raise HTTPException(status_code=415, detail="Envoie un PDF ou une image (PNG, JPEG, WebP).")
    name = file_name.replace("/", "_").replace("\\", "_").strip() or "certificat-pps"
    certificate = db.get(PpsCertificate, profile.id)
    if certificate is None:
        certificate = PpsCertificate(athlete_profile_id=profile.id)
        db.add(certificate)
    certificate.file_name = name
    certificate.content_type = content_type
    certificate.size_bytes = len(data)
    certificate.data = data
    certificate.uploaded_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    return CertificateInfo(file_name=name, content_type=content_type, size_bytes=len(data))


@router.get("/certificate")
def get_certificate(
    download: bool = Query(default=False),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    certificate = db.get(PpsCertificate, athlete_profile_id)
    if certificate is None:
        raise HTTPException(status_code=404, detail="Aucun certificat.")
    disposition = "attachment" if download else "inline"
    return Response(
        content=certificate.data,
        media_type=certificate.content_type,
        headers={
            "Content-Disposition": f"{disposition}; filename*=UTF-8''{quote(certificate.file_name)}",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/certificate", status_code=204)
def delete_certificate(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> None:
    certificate = db.get(PpsCertificate, athlete_profile_id)
    if certificate is not None:
        db.delete(certificate)
        db.commit()
