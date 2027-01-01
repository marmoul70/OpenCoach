"""Gammes d'échauffement, proprioception, musculation à la carte et respiration (contenu fixe)."""

from fastapi import APIRouter

from opencoach.api.strength_answers import (
    BreathingAnswer,
    DrillsAnswer,
    GymAnswer,
    HiitAnswer,
)
from opencoach.coaching.breathing import (
    BREATHING_EXERCISES,
    DRILL_BREATH,
    RUNNING_TIPS,
    strength_breath,
)
from opencoach.planning.sessions.prescription.exercise_guide import guide_for
from opencoach.coaching.drills import DRILL_ROUTINES
from opencoach.coaching.gym_sessions import GYM_SESSIONS
from opencoach.coaching.hiit_sessions import HIIT_SESSIONS
from opencoach.coaching.warmups import hiit_warmup_payload, strength_warmup_payload
from opencoach.coaching.mobility import MobilityRoutine
from opencoach.coaching.proprioception import PROPRIOCEPTION_BREATH, PROPRIOCEPTION_ROUTINES

router = APIRouter(prefix="/api/coach", tags=["coach"])


def routine_payload(routine: MobilityRoutine, breath: str) -> dict:
    return {
        "key": routine.key,
        "name": routine.name,
        "focus": routine.focus,
        "minutes": routine.minutes,
        "change_seconds": routine.change,
        "exercises": [
            {
                "name": item.name,
                "sets": item.sets,
                "reps": item.reps,
                "how": item.how,
                "avoid": item.avoid,
                "breath": breath,
            }
            for item in routine.stretches
        ],
    }


@router.get("/drills")
def get_drills() -> DrillsAnswer:
    return {"routines": [routine_payload(routine, DRILL_BREATH) for routine in DRILL_ROUTINES]}


@router.get("/proprioception")
def get_proprioception() -> DrillsAnswer:
    return {"routines": [routine_payload(routine, PROPRIOCEPTION_BREATH) for routine in PROPRIOCEPTION_ROUTINES]}


@router.get("/breathing")
def get_breathing() -> BreathingAnswer:
    return {
        "exercises": [
            {
                "key": item.key,
                "name": item.name,
                "focus": item.focus,
                "how": item.how,
                "inhale": item.inhale,
                "hold": item.hold,
                "exhale": item.exhale,
                "hold_after": item.hold_after,
                "minutes": item.minutes,
            }
            for item in BREATHING_EXERCISES
        ],
        "running_tips": [{"title": tip.title, "text": tip.text} for tip in RUNNING_TIPS],
    }



@router.get("/gym")
def get_gym_sessions() -> GymAnswer:
    """Séances de musculation à la carte, au format du renforcement guidé."""
    return {
        "sessions": [
            {
                "key": session.key,
                "name": session.name,
                "focus": session.focus,
                "equipment": session.equipment,
                "minutes": session.minutes,
                "warmup": strength_warmup_payload([exercise.name for exercise in session.exercises]),
                "exercises": [
                    {
                        "name": exercise.name,
                        "sets": exercise.sets,
                        "reps": exercise.reps,
                        "how": guide.how if (guide := guide_for(exercise.name)) else None,
                        "avoid": guide.avoid if guide else None,
                        "breath": strength_breath(exercise.name),
                    }
                    for exercise in session.exercises
                ],
            }
            for session in GYM_SESSIONS
        ]
    }


@router.get("/hiit")
def get_hiit_sessions() -> HiitAnswer:
    """Séances HIIT à la carte : tours enchaînés, effort et récupération chronométrés."""
    return {
        "sessions": [
            {
                "key": session.key,
                "name": session.name,
                "format": session.format,
                "focus": session.focus,
                "minutes": session.minutes,
                "rounds": session.rounds,
                "work_seconds": session.work_seconds,
                "rest_seconds": session.rest_seconds,
                "round_rest_seconds": session.round_rest_seconds,
                "warmup": hiit_warmup_payload(),
                "exercises": [
                    {
                        "name": move.name,
                        "sets": session.rounds,
                        "reps": session.reps,
                        "how": " ".join(filter(None, [move.note, guide.how if (guide := guide_for(move.name)) else None])),
                        "avoid": guide.avoid if guide else None,
                        "breath": strength_breath(move.name),
                    }
                    for move in session.moves
                ],
            }
            for session in HIIT_SESSIONS
        ]
    }
