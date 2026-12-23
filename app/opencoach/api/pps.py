"""Profil sportif → PPS : numéro, date de délivrance, validité."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models import AthleteProfile, BudgetEntry
from opencoach.database.session import get_db
from opencoach.planning.pps import PPS_PRICE_CENTS, PPS_URL
from opencoach.services.pps import paris_today, state_for

router = APIRouter(prefix="/api/profile/pps", tags=["profile"])


class PpsRace(BaseModel):
    id: str
    name: str
    date: date


class PpsResponse(BaseModel):
    number: str | None
    issued_on: date
    expires_on: date
    days_left: int
    status: str
    uncovered_races: list[PpsRace]
    renew_url: str = PPS_URL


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
    db.commit()
