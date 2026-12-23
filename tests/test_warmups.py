"""Échauffements détaillés : course, renforcement, bibliothèque."""

import re

from opencoach.coaching.warmups import (
    STRENGTH_WARMUPS,
    running_cooldown,
    running_warmup,
    strength_warmup_kind,
    strength_warmup_payload,
)
from opencoach.planning.sessions.library import build_session_library
from opencoach.planning.sessions.prescription.exercise_guide import guide_for


def _minutes(lines):
    return sum(int(match.group(1)) for line in lines if (match := re.match(r"(\d+) min", line)))


def test_quality_warmup_fills_the_step():
    lines = running_warmup("threshold", 20)
    assert lines[0].startswith("10 min de footing très facile")
    assert any(line.startswith("Gammes") for line in lines)
    assert any("accélérations" in line for line in lines)
    # Footing + montée d'allure + 1 min de trot : les gammes et accélérations font le reste.
    assert _minutes(lines) == 15
    assert _minutes(running_warmup("threshold", 30)) == 25


def test_each_kind_has_its_own_warmup():
    assert any("Gammes trail" in line for line in running_warmup("uphill_strength"))
    assert any("descentes" in line for line in running_warmup("downhill_specificity"))
    assert any("seuil 1" in line for line in running_warmup("aerobic_endurance"))
    assert any("Gammes courtes" in line for line in running_warmup("pre_race_activation"))


def test_easy_runs_stay_in_one_block():
    for kind in ("aerobic_easy", "recovery", "return_to_running"):
        assert running_warmup(kind) == ()
        assert running_cooldown(kind) == ()


def test_strength_warmup_matches_the_session():
    assert strength_warmup_kind(["Squat gobelet", "Fentes arrière"]) == "legs"
    assert strength_warmup_kind(["Curl biceps haltères", "Dips sur chaise"]) == "upper"
    assert strength_warmup_kind(["Gainage ventral", "Dead bug", "Pont fessier"]) == "core"
    assert strength_warmup_kind(["Squat gobelet", "Pompes"]) == "full"


def test_strength_warmup_exercises_are_explained():
    for kind in STRENGTH_WARMUPS:
        if kind == "hiit":
            continue
        payload = strength_warmup_payload({"legs": ["Squat"], "upper": ["Pompes"], "core": ["Gainage ventral"], "full": ["Squat", "Pompes"]}[kind])
        assert payload and all(item["how"] and item["avoid"] and item["sets"] == 1 for item in payload)
    for warmup in STRENGTH_WARMUPS.values():
        for item in warmup:
            assert item.how or guide_for(item.name), item.name


def test_library_sessions_carry_their_warmup():
    families = {family.key: family for family in build_session_library()}
    assert all(session.warmup and session.cooldown and session.effort for session in families["vo2max"].sessions)
    assert all(session.warmup for session in families["gym"].sessions)
    assert all(session.warmup for session in families["strength_legs"].sessions)
    easy = {session.name: session for session in families["easy"].sessions}
    assert easy["Endurance facile"].start_note and not easy["Endurance facile"].warmup
    assert easy["Activation avant course"].warmup
    assert not any(session.warmup for session in families["mobility"].sessions)


def test_guidance_details_the_warmup_step():
    from types import SimpleNamespace

    from opencoach.coaching.session_guidance import SessionGuidance, SessionGuidanceStep, _with_warmup_detail

    step = SessionGuidanceStep(title="Échauffement", description="", duration_minutes=20)
    guidance = SessionGuidance(
        session_type="vo2max", objective="", coach_rationale="", terrain_recommendation="",
        preparation=(), warmup=(step,), main_set=(), cooldown=(SessionGuidanceStep(title="Retour", description="", duration_minutes=10),),
        execution_advice=(), warnings=(), analysis_targets=(),
    )
    detailed = _with_warmup_detail(SimpleNamespace(type="vo2max"), guidance)
    assert len(detailed.warmup[0].intervals) == 5
    assert detailed.warmup[0].duration_minutes == 20
    assert detailed.cooldown[0].intervals[0].work.startswith("8 min")
