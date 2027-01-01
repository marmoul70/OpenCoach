"""Séances de renforcement créées à la demande : générer, remplacer un exercice, programmer."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from opencoach.api.strength_answers import (
    AddedStrength,
    AlternativesAnswer,
    GeneratedStrengthAnswer,
    GuidedExercise,
    MyStrengthAnswer,
    OptionalStrengthAnswer,
    SavedStrengthAnswer,
    StrengthDoneAnswer,
    StrengthFeelingAnswer,
    StrengthOverviewAnswer,
)
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.breathing import strength_breath
from opencoach.coaching.warmups import strength_warmup_payload
from opencoach.database.models import AthleteProfile
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.models.training_session import TrainingSession
from opencoach.planning.sessions.exercises.catalog import CATALOG
from opencoach.planning.sessions.exercises.generator import (
    MAX_MINUTES,
    MIN_MINUTES,
    GenerationRequest,
    alternatives,
    generate_session,
)
from opencoach.planning.sessions.prescription.exercise_guide import guide_for
from opencoach.planning.sessions.prescription.strength import (
    StrengthExercise,
    describe_strength_exercises,
    strength_minutes,
)
from opencoach.services import strength_equipment, strength_page, strength_sessions
from opencoach.services.optional_strength import load_optional_strength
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
    # Exercices des dernières séances proposées sur l'appareil : moins prioritaires.
    previous: list[str] = Field(default_factory=list, max_length=40)


class AlternativesPayload(GeneratePayload):
    name: str = Field(max_length=120)
    session: list[str] = Field(default_factory=list, max_length=12)


class PlannedExercise(BaseModel):
    name: str = Field(max_length=120)
    sets: int = Field(ge=1, le=10)
    # « 10 par jambe », « 30 s », « 10 · avec un pack de 6 bouteilles d'eau ».
    reps: str = Field(max_length=100)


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
    effort, harder, eased = strength_sessions.feeling_adjustment(strength_sessions.last_feeling(db, athlete_profile_id, today))
    return GenerationRequest(
        effort=effort,
        mastered=harder,
        eased=eased,
        minutes=payload.minutes,
        zones=tuple(payload.zones),
        goal=payload.goal,
        level=payload.level,
        equipment=strength_equipment.owned(db, athlete_profile_id),
        loads=strength_equipment.loads(db, athlete_profile_id),
        favorites=frozenset(name for name, value in preferences.items() if value == "favorite"),
        avoided=frozenset(name for name, value in preferences.items() if value == "avoid"),
        sore_joints=strength_sessions.sore_joints(db, athlete_profile_id, today),
        recent=frozenset(payload.previous) | strength_sessions.recent_exercise_names(db, athlete_profile_id, today),
        seed=payload.seed,
    )


def _exercise_payload(exercise: StrengthExercise) -> GuidedExercise:
    guide = guide_for(exercise.name)
    return {
        "name": exercise.name,
        "sets": exercise.sets,
        "reps": exercise.reps,
        "how": guide.how if guide else None,
        "avoid": guide.avoid if guide else None,
        "breath": strength_breath(exercise.name),
    }


@router.post("/generate")
def post_generate(
    payload: GeneratePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> GeneratedStrengthAnswer:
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
) -> AlternativesAnswer:
    request = _request(db, athlete_profile_id, payload)
    found = alternatives(payload.name, request, set(payload.session))
    return {"alternatives": [_exercise_payload(item) for item in found]}


@router.post("/schedule", status_code=201)
def post_schedule(
    payload: SchedulePayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> AddedStrength:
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
        intensity="easy",
        prescription={"work_structure": {"type": "strength", "description": description}, "generated_strength": True},
    )
    created = SqlTrainingSessionRepository(db).save_session(athlete_profile_id, session)
    return {"id": str(created.id), "date": created.date.isoformat(), "minutes": minutes}


def _optional_payload(suggestion) -> dict | None:
    if suggestion is None:
        return None
    return {
        "date": suggestion.day.isoformat(),
        "title": suggestion.title,
        "zones": list(suggestion.zones),
        "minutes": suggestion.minutes,
        "reason": suggestion.reason,
    }


@router.get("/optional")
def get_optional(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> OptionalStrengthAnswer:
    """Seconde séance de renfo proposée cette semaine, facultative."""

    return {"suggestion": _optional_payload(load_optional_strength(db, athlete_profile_id, today=_today()))}


@router.post("/optional", status_code=201)
def post_optional(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> AddedStrength:
    """Ajoute la séance proposée au Plan, en plus du programme (hors charge)."""

    today = _today()
    suggestion = load_optional_strength(db, athlete_profile_id, today=today)
    if suggestion is None:
        raise HTTPException(status_code=409, detail="Plus de renfo en option à proposer cette semaine.")
    level = strength_sessions.strength_context(db, athlete_profile_id, today).level
    request = _request(db, athlete_profile_id, GeneratePayload(
        minutes=suggestion.minutes, zones=list(suggestion.zones), goal="runner", level=level,
        seed=suggestion.day.toordinal() % 1_000_000,
    ))
    generated = generate_session(request)
    description = describe_strength_exercises(generated.exercises)
    session = TrainingSession(
        id=None,
        date=suggestion.day,
        type="strength",
        sport_type="strength",
        title=suggestion.title,
        description=description,
        duration_minutes=max(10, round(strength_minutes(generated.exercises))),
        intensity="easy",
        prescription={
            "work_structure": {"type": "strength", "description": description},
            "generated_strength": True,
            "optional_strength": True,
        },
    )
    created = SqlTrainingSessionRepository(db).save_session(athlete_profile_id, session)
    return {"id": str(created.id), "date": created.date.isoformat(), "minutes": created.duration_minutes}


class SavedPayload(BaseModel):
    name: str = Field(max_length=120)
    exercises: list[PlannedExercise] = Field(min_length=1, max_length=12)


class DonePayload(BaseModel):
    title: str = Field(max_length=120)
    exercises: list[PlannedExercise] = Field(min_length=1, max_length=12)
    saved_id: UUID | None = None


def _saved_payload(row) -> SavedStrengthAnswer:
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
) -> MyStrengthAnswer:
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
) -> SavedStrengthAnswer:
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
) -> SavedStrengthAnswer:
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
) -> StrengthDoneAnswer:
    """Séance à la carte terminée : gardée pour varier les prochaines, hors charge."""

    try:
        log = strength_sessions.log_done(
            db, athlete_profile_id, _today(), payload.title, [item.model_dump() for item in payload.exercises], payload.saved_id
        )
    except strength_sessions.StrengthSessionError as exc:
        raise _bad_request(exc) from exc
    session = _done_session(db, athlete_profile_id, log)
    return {"done_on": log.done_on.isoformat(), "session_id": str(session.id) if session is not None else None}


def _done_session(db: Session, athlete_profile_id: UUID, log) -> TrainingSession | None:
    """La séance faite entre dans le Plan du jour, faite et en plus du programme.

    Rien n'y est associé : l'athlète choisit lui-même la sortie de sa montre depuis la page de la séance.
    """

    exercises = tuple(
        StrengthExercise(name=str(item["name"]), sets=int(item.get("sets") or 1), reps=str(item.get("reps") or ""))
        for item in (log.exercises or [])
        if isinstance(item, dict) and item.get("name")
    )
    if not exercises:
        return None
    description = describe_strength_exercises(exercises)
    session = TrainingSession(
        id=None,
        date=log.done_on,
        type="strength",
        sport_type="strength",
        title=log.title,
        description=description,
        duration_minutes=max(10, round(strength_minutes(exercises))),
        intensity="easy",
        status="completed",
        prescription={
            "work_structure": {"type": "strength", "description": description},
            "generated_strength": True,
            "strength_log_id": str(log.id),
        },
    )
    return SqlTrainingSessionRepository(db).save_session(athlete_profile_id, session)


class FeelingPayload(BaseModel):
    title: str = Field(max_length=120)
    feeling: str = Field(pattern="^(easy|good|hard)$")
    exercises: list[str] = Field(default_factory=list, max_length=12)


_FEELING_NOTES = {
    "easy": "Noté : la prochaine séance sera un peu plus dure (versions plus dures, un peu plus de répétitions).",
    "good": "Noté : on garde ce rythme, la progression continue normalement.",
    "hard": "Noté : la prochaine séance sera un peu plus facile (versions plus faciles, un peu moins de répétitions).",
}


@router.post("/feeling", status_code=201)
def post_feeling(
    payload: FeelingPayload,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> StrengthFeelingAnswer:
    """Ressenti de fin de séance guidée (renfo du Plan ou à la carte) : règle la prochaine séance créée."""

    try:
        row = strength_sessions.record_feeling(db, athlete_profile_id, _today(), payload.title, payload.feeling, payload.exercises)
    except strength_sessions.StrengthSessionError as exc:
        raise _bad_request(exc) from exc
    db.commit()
    return {"feeling": row.feeling, "note": _FEELING_NOTES[row.feeling]}


@router.get("/overview")
def get_overview(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> StrengthOverviewAnswer:
    """Page Renfo : séances faites (programme, en plus, à la carte), renfo de la semaine et régularité."""

    data = strength_page.overview(db, athlete_profile_id, _today())
    for item in data["history"] + data["week"]:
        exercises = [StrengthExercise(name=e["name"], sets=e["sets"], reps=e["reps"]) for e in item["exercises"]]
        item["exercises"] = [_exercise_payload(exercise) for exercise in exercises]
        item["warmup"] = strength_warmup_payload([exercise.name for exercise in exercises]) if exercises else []
    return data
