"""Chaque exercice du moteur a son dessin, sous le même nom."""

import re
from pathlib import Path

from opencoach.coaching.drills import DRILL_ROUTINES
from opencoach.coaching.gym_sessions import GYM_SESSIONS
from opencoach.coaching.hiit_sessions import HIIT_SESSIONS
from opencoach.coaching.mobility import ROUTINES
from opencoach.coaching.proprioception import PROPRIOCEPTION_ROUTINES
from opencoach.coaching.warmups import STRENGTH_WARMUPS
from opencoach.planning.sessions.exercises.catalog import EXERCISES
from opencoach.planning.sessions.library import build_session_library

_SOURCE = Path(__file__).parents[1] / "frontend/src/modules/exercises/drawings.ts"
# Le mouvement se fait vers l'avant, de face : illisible en dessin simple.
_TEXT_ONLY = {"Pallof press (élastique)"}


def test_tous_les_exercices_ont_un_dessin():
    drawn = set(re.findall(r'^  "([^"]+)":', _SOURCE.read_text(encoding="utf-8"), re.MULTILINE))
    strength = {
        exercise.name
        for family in build_session_library()
        if family.key.startswith("strength")
        for session in family.sessions
        for exercise in session.exercises
    }
    strength |= {exercise.name for session in GYM_SESSIONS for exercise in session.exercises}
    strength |= {move.name for session in HIIT_SESSIONS for move in session.moves}
    strength |= {item.name for warmup in STRENGTH_WARMUPS.values() for item in warmup}
    strength |= {exercise.name for exercise in EXERCISES}
    stretches = {item.name for routine in ROUTINES + DRILL_ROUTINES + PROPRIOCEPTION_ROUTINES for item in routine.stretches}
    assert (strength | stretches) - drawn == _TEXT_ONLY
    assert drawn <= strength | stretches
