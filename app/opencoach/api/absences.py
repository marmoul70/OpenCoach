"""Absences prévues : vacances, déplacements, travail.

Une absence est une indisponibilité datée (``athlete_constraints``) : le
programme ne place aucune séance ces jours-là (ou des séances courtes si
l'athlète garde un peu de temps) et la semaine en cours est refaite. Les
séances déjà prévues pendant une absence complète sont annulées ; celles
déjà envoyées à la montre sont signalées, à retirer de COROS à la main.
Les arrêts pour blessure ou maladie restent gérés par la reprise.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import date, timedelta
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from opencoach.api.coaching.dependencies import get_athlete_constraint_planning_service
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.constraint_planning import AthleteConstraintPlanningService
from opencoach.database.repositories import (
    AthleteConstraintRepositoryError,
    SqlAthleteConstraintRepository,
    SqlTrainingSessionRepository,
)
from opencoach.database.session import get_db
from opencoach.models import AthleteConstraint

router = APIRouter(prefix="/api/absences", tags=["absences"])

AbsenceKind = Literal["travel", "work", "family", "other"]
ABSENCE_KINDS = ("travel", "work", "family", "personal", "other")
MAX_DAYS = 92
# Repère posé sur une séance annulée par une absence, pour la remettre si
# l'absence est supprimée ou raccourcie (une annulation de l'athlète, elle,
# est gardée par le recalcul de la semaine).
ABSENCE_MARK = "cancelled_by_absence"
LIMITED_MINUTES = (15, 240)


class AbsencePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start_date: date
    end_date: date
    kind: AbsenceKind = "travel"
    # Aucune séance, ou un peu de temps chaque jour.
    limited_minutes: int | None = Field(default=None, ge=LIMITED_MINUTES[0], le=LIMITED_MINUTES[1])
    note: str | None = Field(default=None, max_length=200)


class WatchSession(BaseModel):
    date: date
    title: str


class AbsenceResponse(BaseModel):
    id: UUID
    start_date: date
    end_date: date
    kind: str
    limited_minutes: int | None
    note: str | None
    # Séances annulées par l'absence, déjà sur la montre (réponse d'écriture seulement).
    cancelled: int = 0
    remove_from_watch: list[WatchSession] = []


def get_today() -> date:
    return date.today()


def _response(item: AthleteConstraint, **extra) -> AbsenceResponse:
    return AbsenceResponse(
        id=item.id,
        start_date=item.start_date,
        end_date=item.end_date,
        kind=item.constraint_type,
        limited_minutes=item.max_duration_minutes if item.availability == "limited" else None,
        note=item.notes,
        **extra,
    )


def _repository(db: Session) -> SqlAthleteConstraintRepository:
    return SqlAthleteConstraintRepository(db)


def _absences(db: Session, athlete_profile_id: UUID, today: date) -> list[AthleteConstraint]:
    items = _repository(db).list_overlapping(athlete_profile_id, today, today + timedelta(days=730))
    return sorted(
        (item for item in items if item.constraint_type in ABSENCE_KINDS and item.end_date >= today),
        key=lambda item: item.start_date,
    )


def _domain(constraint_id: UUID, payload: AbsencePayload, today: date) -> AthleteConstraint:
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=422, detail="La fin doit être après le début.")
    if payload.end_date < today:
        raise HTTPException(status_code=422, detail="Cette absence est déjà passée.")
    if (payload.end_date - payload.start_date).days + 1 > MAX_DAYS:
        raise HTTPException(status_code=422, detail="Une absence dure trois mois au plus.")
    limited = payload.limited_minutes is not None
    return AthleteConstraint(
        id=constraint_id,
        start_date=payload.start_date,
        end_date=payload.end_date,
        constraint_type=payload.kind,
        availability="limited" if limited else "unavailable",
        running_allowed=True,
        cross_training_allowed=True,
        max_duration_minutes=payload.limited_minutes,
        notes=(payload.note or "").strip() or None,
    )


def _cancel_sessions(db: Session, athlete_profile_id: UUID, absence: AthleteConstraint, today: date):
    """Annule les séances prévues pendant une absence complète."""

    if absence.availability != "unavailable":
        return 0, []
    repository = SqlTrainingSessionRepository(db)
    cancelled = 0
    on_watch: list[WatchSession] = []
    start = max(absence.start_date, today)
    for session in repository.list_sessions_between(athlete_profile_id, start, absence.end_date):
        if session.status != "planned" or session.activity_id is not None or session.type == "rest":
            continue
        prescription = {**(session.prescription or {}), ABSENCE_MARK: str(absence.id)}
        repository.save_session(athlete_profile_id, replace(session, status="skipped", prescription=prescription))
        cancelled += 1
        if session.coros_workout_id:
            on_watch.append(WatchSession(date=session.date, title=session.title))
    return cancelled, on_watch


def _restore_sessions(db: Session, athlete_profile_id: UUID, absence: AthleteConstraint, today: date) -> None:
    """Remet au programme les séances qu'une absence avait annulées.

    Appelé avant de supprimer ou de modifier l'absence : le recalcul de la
    semaine retrouve alors ces séances comme prévues. Une séance déjà sur la
    montre reste annulée : l'athlète a été invité à la supprimer de COROS.
    """

    repository = SqlTrainingSessionRepository(db)
    for session in repository.list_sessions_between(athlete_profile_id, max(absence.start_date, today), absence.end_date):
        prescription = session.prescription or {}
        if session.status != "skipped" or prescription.get(ABSENCE_MARK) != str(absence.id):
            continue
        rest = {key: value for key, value in prescription.items() if key != ABSENCE_MARK}
        status_after = "skipped" if session.coros_workout_id else "planned"
        repository.save_session(athlete_profile_id, replace(session, status=status_after, prescription=rest or None))


def _save(
    service: AthleteConstraintPlanningService,
    athlete_profile_id: UUID,
    absence: AthleteConstraint,
    today: date,
) -> AthleteConstraint:
    try:
        return service.save(athlete_profile_id=athlete_profile_id, constraint=absence, reference_date=today)
    except AthleteConstraintRepositoryError as exc:
        raise HTTPException(status_code=503, detail="Impossible d'enregistrer l'absence.") from exc


@router.get("", response_model=list[AbsenceResponse])
def list_absences(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    today: date = Depends(get_today),
) -> list[AbsenceResponse]:
    """Absences en cours et à venir."""

    return [_response(item) for item in _absences(db, athlete_profile_id, today)]


@router.post("", response_model=AbsenceResponse, status_code=status.HTTP_201_CREATED)
def create_absence(
    payload: AbsencePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    service: AthleteConstraintPlanningService = Depends(get_athlete_constraint_planning_service),
    today: date = Depends(get_today),
) -> AbsenceResponse:
    absence = _domain(uuid4(), payload, today)
    saved = _save(service, athlete_profile_id, absence, today)
    cancelled, on_watch = _cancel_sessions(db, athlete_profile_id, saved, today)
    return _response(saved, cancelled=cancelled, remove_from_watch=on_watch)


def _existing(db: Session, athlete_profile_id: UUID, absence_id: UUID) -> AthleteConstraint:
    existing = _repository(db).get_constraint(athlete_profile_id, absence_id)
    if existing is None or existing.constraint_type not in ABSENCE_KINDS:
        raise HTTPException(status_code=404, detail="Absence introuvable.")
    return existing


@router.put("/{absence_id}", response_model=AbsenceResponse)
def update_absence(
    absence_id: UUID,
    payload: AbsencePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    service: AthleteConstraintPlanningService = Depends(get_athlete_constraint_planning_service),
    today: date = Depends(get_today),
) -> AbsenceResponse:
    existing = _existing(db, athlete_profile_id, absence_id)
    _restore_sessions(db, athlete_profile_id, existing, today)
    saved = _save(service, athlete_profile_id, _domain(absence_id, payload, today), today)
    cancelled, on_watch = _cancel_sessions(db, athlete_profile_id, saved, today)
    return _response(saved, cancelled=cancelled, remove_from_watch=on_watch)


@router.delete("/{absence_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_absence(
    absence_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    service: AthleteConstraintPlanningService = Depends(get_athlete_constraint_planning_service),
    today: date = Depends(get_today),
) -> Response:
    existing = _existing(db, athlete_profile_id, absence_id)
    _restore_sessions(db, athlete_profile_id, existing, today)
    try:
        service.delete(athlete_profile_id=athlete_profile_id, constraint_id=absence_id, reference_date=today)
    except AthleteConstraintRepositoryError as exc:
        raise HTTPException(status_code=503, detail="Impossible de supprimer l'absence.") from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
