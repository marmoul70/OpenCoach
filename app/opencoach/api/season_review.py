"""Bilan de l'année (année civile)."""

from dataclasses import asdict
from datetime import date
from uuid import UUID

import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from opencoach.api.jobs import JobResponse, job_response
from opencoach.authentication.dependencies import get_current_athlete_profile_id, get_current_user_id
from opencoach.database.models.user import User
from opencoach.database.session import get_db
from opencoach.email_service import describe_mail_error
from opencoach.security import SecretCipherError
from opencoach.services import background
from opencoach.services.mail_settings import MailNotConfiguredError
from opencoach.services.season_review import altitude_profiles, available_years, build_review_for
from opencoach.services.year_souvenir import NothingToShowError, send_souvenir

logger = logging.getLogger(__name__)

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


@router.post("/email", response_model=JobResponse, status_code=202)
def email_season_review(
    year: int | None = Query(default=None, ge=2000, le=2100),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    user_id: UUID = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> JobResponse:
    """Envoie le souvenir de l'année à l'adresse du compte, en tâche de fond (images et e-mail prennent du temps)."""

    from opencoach.services.mail_settings import load_smtp_config

    today = date.today()
    recipient = db.get(User, user_id).email
    try:
        load_smtp_config(db)
    except (MailNotConfiguredError, SecretCipherError) as exc:
        raise HTTPException(status_code=409, detail="Aucun serveur d'e-mails n'est prêt : vois avec l'administrateur.") from exc
    factory = background.session_factory(db)

    def work(_job: background.Job) -> dict:
        with factory() as session:
            try:
                send_souvenir(session, athlete_profile_id=athlete_profile_id, recipient=recipient, year=year or today.year, today=today)
            except NothingToShowError as exc:
                raise background.JobError(str(exc)) from exc
            except Exception as exc:  # noqa: BLE001  (cause expliquée en clair)
                logger.warning("Souvenir de l'année non envoyé : %s", type(exc).__name__)
                raise background.JobError(describe_mail_error(exc)) from exc
        return {"message": f"Envoyé à {recipient}."}

    return job_response(background.start("season_email", user_id, work))


@router.get("/month")
def get_month_report(
    year: int = Query(ge=2000, le=2100),
    month: int = Query(ge=1, le=12),
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Bilan complet d'un mois : chiffres, programme, nuits, forme et conseils du coach."""

    from opencoach.services.monthly_report import build_report, paris_today

    today = paris_today()
    if (year, month) > (today.year, today.month):
        raise HTTPException(status_code=404, detail="Ce mois n'est pas encore commencé.")
    report = build_report(db, athlete_profile_id, year=year, month=month, today=today)
    payload = asdict(report)
    payload["in_progress"] = (year, month) == (today.year, today.month)
    return payload
