"""Gammes d'échauffement, proprioception et exercices de respiration (contenu fixe)."""

from fastapi import APIRouter

from opencoach.coaching.breathing import (
    BREATHING_EXERCISES,
    DRILL_BREATH,
    RUNNING_TIPS,
)
from opencoach.coaching.drills import DRILL_ROUTINES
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
def get_drills() -> dict:
    return {"routines": [routine_payload(routine, DRILL_BREATH) for routine in DRILL_ROUTINES]}


@router.get("/proprioception")
def get_proprioception() -> dict:
    return {"routines": [routine_payload(routine, PROPRIOCEPTION_BREATH) for routine in PROPRIOCEPTION_ROUTINES]}


@router.get("/breathing")
def get_breathing() -> dict:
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

