"""Séances de renforcement créées à la demande : générer, remplacer un exercice, programmer."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.breathing import strength_breath
from opencoach.coaching.warmups import strength_warmup_payload
from opencoach.database.models import AthleteProfile, DailyCheckIn
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.models.training_session import TrainingSession
from opencoach.planning.sessions.exercises.catalog import CATALOG, owned_equipment
from opencoach.planning.sessions.exercises.generator import (
    GOALS,
    MAX_MINUTES,
    MIN_MINUTES,
    ZONES,
    GenerationRequest,
    alternatives,
    generate_session,
    sore_joints_from_areas,
)
from opencoach.planning.sessions.prescription.exercise_guide import guide_for
from opencoach.planning.sessions.prescription.strength import (
    StrengthExercise,
    describe_strength_exercises,
    strength_minutes,
)
from opencoach.services import strength_sessions
from opencoach.services.session_preferences import preference_map

router = APIRouter(prefix="/api/coach/strength", tags=["renforcement"])

PARIS = ZoneInfo("Europe/Paris")
# Gêne signalée dans le Ressenti ces derniers jours : les articulations concernées sont épargnées.
SORE_DAYS = 3


class GeneratePayload(BaseModel):
    minutes: int = Field(default=30, ge=MIN_MINUTES, le=MAX_MINUTES)
    zones: list[str] = Field(default_factory=lambda: ["full"], max_length=4)
    goal: str = "runner"
    level: int = Field(default=2, ge=1, le=3)
    seed: int = Field(default=0, ge=0, le=1_000_000)
    # Exercices de la version précédente : moins prioritaires (« Autre version »).
    previous: list[str] = Field(default_factory=list, max_length=12)


class AlternativesPayload(GeneratePayload):
    name: str = Field(max_length=120)
    session: list[str] = Field(default_factory=list, max_length=12)


class PlannedExercise(BaseModel):
    name: str = Field(max_length=120)
    sets: int = Field(ge=1, le=10)
    reps: str = Field(max_length=40)


class SchedulePayload(BaseModel):
    date: date
    title: str = Field(max_length=120)
    exercises: list[PlannedExercise] = Field(min_length=1, max_length=12)


def _today() -> date:
    return datetime.now(PARIS).date()


def _request(db: Session, athlete_profile_id: UUID, payload: GeneratePayload) -> GenerationRequest:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profil introuvable.")
    preferences = preference_map(db, athlete_profile_id)
    today = _today()
    areas = [
        str(item.get("area", ""))
        for checkin in db.scalars(
            select(DailyCheckIn).where(
                DailyCheckIn.athlete_profile_id == athlete_profile_id,
                DailyCheckIn.date > today - timedelta(days=SORE_DAYS),
                DailyCheckIn.date <= today,
            )
        )
        for item in (checkin.pain_locations or [])
        if isinstance(item, dict)
    ]
    return GenerationRequest(
        minutes=payload.minutes,
        zones=tuple(payload.zones),
        goal=payload.goal,
        level=payload.level,
        equipment=owned_equipment(profile.strength_equipment),
        favorites=frozenset(name for name, value in preferences.items() if value == "favorite"),
        avoided=frozenset(name for name, value in preferences.items() if value == "avoid"),
        sore_joints=sore_joints_from_areas(areas),
        recent=frozenset(payload.previous) | strength_sessions.recent_exercise_names(db, athlete_profile_id, today),
        seed=payload.seed,
    )


def _exercise_payload(exercise: StrengthExercise) -> dict:
    guide = guide_for(exercise.name)
    return {
        "name": exercise.name,
        "sets": exercise.sets,
        "reps": exercise.reps,
        "how": guide.how if guide else None,
        "avoid": guide.avoid if guide else None,
        "breath": strength_breath(exercise.name),
    }


@router.get("/options")
def get_options() -> dict:
    return {"zones": ZONES, "goals": GOALS, "min_minutes": MIN_MINUTES, "max_minutes": MAX_MINUTES}


@router.post("/generate")
def post_generate(
    payload: GeneratePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    request = _request(db, athlete_profile_id, payload)
    session = generate_session(request)
    return {
        "title": session.title,
        "minutes": session.minutes,
        "zones": list(session.request.zones),
        "goal": session.request.goal,
        "level": session.request.level,
        "spared_joints": sorted(request.sore_joints),
        "equipment": sorted(request.equipment),
        "warmup": strength_warmup_payload([item.name for item in session.exercises]),
        "exercises": [_exercise_payload(item) for item in session.exercises],
    }


@router.post("/alternatives")
def post_alternatives(
    payload: AlternativesPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    request = _request(db, athlete_profile_id, payload)
    found = alternatives(payload.name, request, set(payload.session))
    return {"alternatives": [_exercise_payload(item) for item in found]}


@router.post("/schedule", status_code=201)
def post_schedule(
    payload: SchedulePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Ajoute la séance au Plan, en plus du programme (hors charge prévue)."""

    if payload.date < _today():
        raise HTTPException(status_code=422, detail="Choisis aujourd'hui ou un jour à venir.")
    unknown = [item.name for item in payload.exercises if item.name not in CATALOG]
    if unknown:
        raise HTTPException(status_code=422, detail=f"Exercice inconnu : {unknown[0]}.")
    exercises = tuple(StrengthExercise(name=item.name, sets=item.sets, reps=item.reps.strip()) for item in payload.exercises)
    description = describe_strength_exercises(exercises)
    minutes = max(10, round(strength_minutes(exercises)))
    session = TrainingSession(
        id=None,
        date=payload.date,
        type="strength",
        sport_type="strength",
        title=payload.title.strip() or "Renforcement",
        description=description,
        duration_minutes=minutes,
        intensity="low",
        prescription={"work_structure": {"type": "strength", "description": description}, "generated_strength": True},
    )
    created = SqlTrainingSessionRepository(db).save_session(athlete_profile_id, session)
    return {"id": str(created.id), "date": created.date.isoformat(), "minutes": minutes}


class SavedPayload(BaseModel):
    name: str = Field(max_length=120)
    exercises: list[PlannedExercise] = Field(min_length=1, max_length=12)


class DonePayload(BaseModel):
    title: str = Field(max_length=120)
    exercises: list[PlannedExercise] = Field(min_length=1, max_length=12)
    saved_id: UUID | None = None


def _saved_payload(row) -> dict:
    exercises = [StrengthExercise(name=item["name"], sets=item["sets"], reps=item["reps"]) for item in row.exercises]
    return {
        "id": str(row.id),
        "name": row.name,
        "minutes": round(strength_minutes(tuple(exercises))),
        "last_done_on": row.last_done_on.isoformat() if row.last_done_on else None,
        "warmup": strength_warmup_payload([item.name for item in exercises]),
        "exercises": [_exercise_payload(item) for item in exercises],
    }


def _bad_request(exc: Exception) -> HTTPException:
    return HTTPException(status_code=422, detail=str(exc))


@router.get("/mine")
def get_mine(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    return {
        "sessions": [_saved_payload(row) for row in strength_sessions.list_saved(db, athlete_profile_id)],
        "history": [
            {"done_on": log.done_on.isoformat(), "title": log.title, "count": len(log.exercises or [])}
            for log in strength_sessions.history(db, athlete_profile_id)
        ],
    }


@router.post("/mine", status_code=201)
def post_mine(
    payload: SavedPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    try:
        row = strength_sessions.save(db, athlete_profile_id, payload.name, [item.model_dump() for item in payload.exercises])
    except strength_sessions.StrengthSessionError as exc:
        raise _bad_request(exc) from exc
    return _saved_payload(row)


@router.put("/mine/{saved_id}")
def put_mine(
    saved_id: UUID,
    payload: SavedPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    try:
        row = strength_sessions.save(db, athlete_profile_id, payload.name, [item.model_dump() for item in payload.exercises], saved_id)
    except strength_sessions.StrengthSessionError as exc:
        raise _bad_request(exc) from exc
    except LookupError as exc:
        raise HTTPException(status_code=404, detail="Séance introuvable.") from exc
    return _saved_payload(row)


@router.delete("/mine/{saved_id}", status_code=204)
def delete_mine(
    saved_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> Response:
    if not strength_sessions.delete(db, athlete_profile_id, saved_id):
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    return Response(status_code=204)


@router.post("/done", status_code=201)
def post_done(
    payload: DonePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> dict:
    """Séance à la carte terminée : gardée pour varier les prochaines, hors charge."""

    try:
        log = strength_sessions.log_done(
            db, athlete_profile_id, _today(), payload.title, [item.model_dump() for item in payload.exercises], payload.saved_id
        )
    except strength_sessions.StrengthSessionError as exc:
        raise _bad_request(exc) from exc
    return {"done_on": log.done_on.isoformat()}
