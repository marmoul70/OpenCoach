"""Renforcement léger pendant la reprise après blessure ou maladie."""

from opencoach.planning.sessions.prescription.physiological import (
    build_intensity_prescription,
    canonical_intensity_for_stimulus,
)
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase


def test_strength_is_hard_outside_return():
    assert canonical_intensity_for_stimulus(
        TrainingStimulus.STRENGTH_LOWER_BODY, TrainingPhase.BUILD
    ) == "hard"


def test_strength_is_easy_during_return():
    for stimulus in (TrainingStimulus.STRENGTH_LOWER_BODY, TrainingStimulus.STRENGTH_CORE):
        assert canonical_intensity_for_stimulus(
            stimulus, TrainingPhase.RETURN_TO_TRAINING
        ) == "easy"

    prescription = build_intensity_prescription(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        physiology=None,
        phase=TrainingPhase.RETURN_TO_TRAINING,
    )
    assert prescription.primary_target.maximum <= 4
    assert any("douleur" in line for line in prescription.guidance)


def test_running_intensity_unchanged_during_return():
    assert canonical_intensity_for_stimulus(
        TrainingStimulus.AEROBIC_EASY, TrainingPhase.RETURN_TO_TRAINING
    ) == canonical_intensity_for_stimulus(TrainingStimulus.AEROBIC_EASY)
