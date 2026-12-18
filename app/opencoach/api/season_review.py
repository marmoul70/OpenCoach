"""Bilan de l'année (année civile)."""

from dataclasses import asdict
from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.session import get_db
from opencoach.services.season_review import altitude_profiles, available_years, build_review_for

router = APIRouter(prefix="/api/season-review", tags=["coach"])


@router.get("")
def get_season_review(
    year: int | None = Query(default=None, ge=2000, le=2100),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Chiffres, régularité, temps forts, courses et conseils d'une année."""

    today = date.today()
    review = build_review_for(db, athlete_profile_id=athlete_profile_id, year=year or today.year, today=today)
    payload = asdict(review)
    profiles = altitude_profiles(db, athlete_profile_id, review.records)
    for record in payload["records"]:
        record["profile"] = profiles.get(f"{record['provider']}/{record['provider_activity_id']}", [])
    payload["available_years"] = available_years(db, athlete_profile_id, today)
    return payload
