"""Catalogue des exercices et matériel de renforcement du profil."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from opencoach.api.strength_answers import (
    ExerciseCatalogAnswer,
)
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.breathing import strength_breath
from opencoach.database.models import AthleteProfile
from opencoach.database.session import get_db
from opencoach.planning.sessions.exercises.catalog import (
    ALIASES,
    EQUIPMENT,
    EXERCISES,
    JOINTS,
    LEVELS,
    MUSCLES,
    PATTERNS,
    TAGS,
)
from opencoach.planning.sessions.prescription.exercise_guide import guide_for
from opencoach.services import strength_equipment

router = APIRouter(tags=["exercices"])


def _profile(db: Session, athlete_profile_id: UUID) -> AthleteProfile:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profil introuvable.")
    return profile


@router.get("/api/coach/exercises")
def get_exercises() -> ExerciseCatalogAnswer:
    """Toutes les fiches, avec les libellés des filtres."""

    items = []
    for exercise in EXERCISES:
        guide = guide_for(exercise.name)
        items.append({
            "name": exercise.name,
            "pattern": exercise.pattern,
            "muscles": exercise.muscles,
            "primary": list(exercise.primary_muscles),
            "level": exercise.level,
            "equipment": list(exercise.equipment),
            "unilateral": exercise.unilateral,
            "impact": exercise.impact,
            "joints": list(exercise.joints),
            "easier": exercise.easier,
            "harder": exercise.harder,
            "dose": exercise.dose,
            "tags": list(exercise.tags),
            "how": guide.how if guide else None,
            "avoid": guide.avoid if guide else None,
            "breath": strength_breath(exercise.name),
            "aliases": list(ALIASES.get(exercise.name, ())),
        })
    return {
        "exercises": items,
        "labels": {
            "patterns": PATTERNS,
            "muscles": MUSCLES,
            "equipment": EQUIPMENT,
            "joints": JOINTS,
            "tags": TAGS,
            "levels": {str(key): value for key, value in LEVELS.items()},
        },
    }


class StrengthEquipment(BaseModel):
    equipment: list[str]


@router.get("/api/profile/strength-equipment", response_model=StrengthEquipment)
def get_strength_equipment(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> StrengthEquipment:
    _profile(db, athlete_profile_id)
    return StrengthEquipment(equipment=sorted(strength_equipment.owned(db, athlete_profile_id)))


@router.put("/api/profile/strength-equipment", response_model=StrengthEquipment)
def put_strength_equipment(
    payload: StrengthEquipment,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> StrengthEquipment:
    _profile(db, athlete_profile_id)
    # Cocher ajoute l'objet au Matériel (prix dans Budget), décocher le range.
    owned = sorted(strength_equipment.set_owned(db, athlete_profile_id, payload.equipment))
    db.commit()
    return StrengthEquipment(equipment=owned)
