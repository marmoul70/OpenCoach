import pytest

from opencoach.planning.sessions.prescription.intervals import (
    WorkStructureType,
    build_work_structure,
)
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase


def _structure(stimulus, phase, week, minutes=35):
    return build_work_structure(
        stimulus=stimulus,
        phase=phase,
        available_minutes=minutes,
        phase_week_index=week,
    )


@pytest.mark.parametrize(
    "stimulus,phase",
    [
        (TrainingStimulus.VO2MAX, TrainingPhase.BASE),
        (TrainingStimulus.VO2MAX, TrainingPhase.BUILD),
        (TrainingStimulus.THRESHOLD, TrainingPhase.BASE),
        (TrainingStimulus.THRESHOLD, TrainingPhase.BUILD),
    ],
)
def test_consecutive_weeks_use_different_forms(stimulus, phase) -> None:
    descriptions = [
        _structure(stimulus, phase, week, 45).description
        for week in (1, 2, 3)
    ]
    assert len(set(descriptions)) == 3


def test_variants_never_exceed_available_time() -> None:
    for stimulus in (TrainingStimulus.VO2MAX, TrainingStimulus.THRESHOLD):
        for phase in (TrainingPhase.BASE, TrainingPhase.BUILD, TrainingPhase.SPECIFIC):
            for week in range(1, 6):
                for minutes in (16, 20, 25, 35, 45):
                    structure = _structure(stimulus, phase, week, minutes)
                    assert structure.planned_minutes <= minutes


def test_pyramid_is_exported_as_several_intervals() -> None:
    structure = _structure(TrainingStimulus.VO2MAX, TrainingPhase.BASE, 3)
    assert structure.structure_type is WorkStructureType.INTERVALS
    assert len(structure.intervals) > 1
    assert structure.description.startswith("Pyramide : ")


def test_short_time_falls_back_to_a_fitting_variant() -> None:
    # La pyramide longue ne tient pas en 12 min : une autre forme est prise.
    structure = _structure(TrainingStimulus.VO2MAX, TrainingPhase.BUILD, 2, 12)
    assert structure.planned_minutes <= 12
    assert structure.intervals
