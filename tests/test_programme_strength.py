"""Le renfo du programme composé par le générateur (lot 4 de la refonte du renfo)."""

from __future__ import annotations

from dataclasses import replace

from opencoach.planning.sessions.exercises.catalog import CATALOG
from opencoach.planning.sessions.exercises.generator import GenerationRequest, generate_session
from opencoach.planning.sessions.prescription.strength import build_strength_exercises, strength_minutes
from opencoach.planning.sessions.variant_preferences import StrengthContext, VariantPreferences, using_preferences
from opencoach.services.strength_sessions import strength_level
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase

LEGS = TrainingStimulus.STRENGTH_LOWER_BODY
CORE = TrainingStimulus.STRENGTH_CORE


def _build(context: StrengthContext | None, stimulus=LEGS, phase=TrainingPhase.BASE, minutes=40, week=1, **preferences):
    with using_preferences(replace(VariantPreferences.of(**preferences), strength=context)):
        return build_strength_exercises(stimulus=stimulus, phase=phase, available_minutes=minutes, phase_week_index=week)


def test_sans_contexte_les_seances_fixes_restent():
    fixed = _build(None)
    with using_preferences(None):
        assert build_strength_exercises(stimulus=LEGS, phase=TrainingPhase.BASE, available_minutes=40) == fixed


def test_seance_generee_tient_le_temps_et_le_materiel():
    for phase in (TrainingPhase.BASE, TrainingPhase.BUILD, TrainingPhase.SPECIFIC, TrainingPhase.TAPER):
        for stimulus in (LEGS, CORE):
            for week in (1, 2, 3):
                exercises = _build(StrengthContext(level=2), stimulus, phase, 35, week)
                assert 2 <= len(exercises) <= 5, (phase, stimulus, week)
                assert strength_minutes(exercises) <= 35 + 1
                assert all(not CATALOG[item.name].equipment or "avec " in item.reps for item in exercises)


def test_jambes_restent_des_jambes_et_varient():
    first = _build(StrengthContext(level=2), week=1)
    patterns = {CATALOG[item.name].pattern for item in first}
    assert patterns & {"squat", "lunge", "hinge", "glute", "calf", "plyo"}
    again = _build(StrengthContext(level=2, recent=frozenset(item.name for item in first)), week=1)
    assert {item.name for item in again} != {item.name for item in first}


def test_entretien_sans_sauts_et_specifique_explosif():
    taper = _build(StrengthContext(level=3), phase=TrainingPhase.TAPER)
    assert not any(CATALOG[item.name].impact for item in taper)
    specific = _build(StrengthContext(level=3), phase=TrainingPhase.SPECIFIC, minutes=30)
    assert any("plyometric" in CATALOG[item.name].tags for item in specific)


def test_genes_et_exercices_a_eviter_respectes():
    exercises = _build(StrengthContext(level=2, sore_joints=frozenset({"knee"})), week=2)
    assert not any("knee" in CATALOG[item.name].joints for item in exercises)
    first = _build(StrengthContext(level=2))
    avoided = _build(StrengthContext(level=2), avoided=[first[0].name])
    assert first[0].name not in {item.name for item in avoided}


def test_exercice_maitrise_remplace_par_plus_dur():
    base = generate_session(GenerationRequest(minutes=40, zones=("legs",), level=1, seed=3))
    mastered = frozenset(item.name for item in base.exercises if CATALOG[item.name].harder)
    assert mastered
    harder = generate_session(GenerationRequest(minutes=40, zones=("legs",), level=1, seed=3, mastered=mastered))
    names = {item.name for item in harder.exercises}
    assert any(CATALOG[name].harder in names for name in mastered)
    assert len(names & mastered) < len(mastered)
    # Jamais plus d'un niveau au-dessus de l'athlète.
    assert max(CATALOG[name].level for name in names) <= 2


def test_course_qui_descend_favorise_l_excentrique():
    tagged = generate_session(GenerationRequest(minutes=40, zones=("legs",), level=2, prefer_tags=frozenset({"eccentric"})))
    assert any("eccentric" in CATALOG[item.name].tags for item in tagged.exercises)


def test_niveau_selon_les_seances_faites():
    assert [strength_level(count) for count in (0, 3, 4, 11, 12, 30)] == [1, 1, 2, 2, 3, 3]
