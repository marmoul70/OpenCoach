"""Séances HIIT à la carte : formats, fiches, échauffement, route."""

from opencoach.api.coaching.guided_routines import get_hiit_sessions
from opencoach.coaching.breathing import strength_breath
from opencoach.coaching.hiit_sessions import HIIT_SESSIONS
from opencoach.planning.sessions.library import build_session_library
from opencoach.planning.sessions.prescription.exercise_guide import guide_for


def test_formats_and_durations():
    by_key = {session.key: session for session in HIIT_SESSIONS}
    tabata = by_key["tabata_legs"]
    # Tabata : huit fois 20 s / 10 s = 4 minutes.
    assert (tabata.work_seconds, tabata.rest_seconds, tabata.rounds * len(tabata.moves)) == (20, 10, 8)
    assert tabata.minutes == 4
    # 40/20 : 4 exercices × 3 tours d'une minute + 2 pauses d'une minute.
    assert by_key["runner_40_20"].minutes == 14
    assert by_key["emom_12"].minutes == 12 and by_key["emom_12"].rest_seconds == 0
    assert not any("saut" in move.name.lower() or "burpee" in move.name.lower() for move in by_key["no_jump"].moves)


def test_every_move_is_explained():
    for session in HIIT_SESSIONS:
        for move in session.moves:
            assert guide_for(move.name), move.name
    assert "souffle court" in strength_breath("Jumping jacks").lower()


def test_library_family_with_warmup():
    family = next(family for family in build_session_library() if family.key == "hiit")
    assert len(family.sessions) == len(HIIT_SESSIONS)
    assert all(session.warmup and session.exercises for session in family.sessions)


def test_route_gives_circuit_and_warmup():
    sessions = {item["key"]: item for item in get_hiit_sessions()["sessions"]}
    emom = sessions["emom_12"]
    assert emom["exercises"][0]["reps"] == "60 s" and emom["exercises"][0]["how"].startswith("8 burpees")
    assert sessions["runner_40_20"]["round_rest_seconds"] == 60
    assert [item["name"] for item in emom["warmup"]][:2] == ["Montées de genoux", "Talons-fesses"]
