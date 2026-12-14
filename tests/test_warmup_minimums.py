"""Échauffement de 20 min et retour au calme de 10 min, au minimum."""

from dataclasses import replace

import pytest

from opencoach.coaching.generation.service import WeeklyTrainingGenerationService
from opencoach.planning.sessions.duration.warmup import (
    has_warmup,
    minimum_session_minutes,
    with_room_for_warmup,
)
from opencoach.planning.sessions.generators import DeterministicSessionGenerator
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.schedule_types import Weekday

from test_weekly_training_generation_service import create_envelope, create_slot

RUNS = [stimulus for stimulus in TrainingStimulus if has_warmup(stimulus)]


def short_slot(stimulus, *, available=None):
    """Créneau dont l'intention ne prévoit que 30 min."""

    slot = create_slot(slot_id="s", day=Weekday.WEDNESDAY, stimulus=stimulus)
    return replace(
        slot,
        intent=replace(slot.intent, duration_min_minutes=20, duration_max_minutes=30),
        duration_available_minutes=available,
    )


def generate(slot, target=30.0):
    envelope = replace(create_envelope(slots=(slot,)), target_duration_minutes=target)
    service = WeeklyTrainingGenerationService(session_generator=DeterministicSessionGenerator())
    return service.generate(envelope=envelope).sessions[0].proposal


@pytest.mark.parametrize("stimulus", RUNS)
@pytest.mark.parametrize("target", [30.0, 90.0, 150.0])
def test_every_run_with_a_warmup_gets_a_full_one(stimulus, target) -> None:
    session = generate(short_slot(stimulus), target)
    phases = {block.phase: block.duration_minutes for block in session.blocks}
    assert phases["warmup"] >= 20
    assert phases["cooldown"] >= 10
    assert session.duration_minutes >= minimum_session_minutes(stimulus)
    assert sum(block.duration_minutes for block in session.blocks) == session.duration_minutes


def test_too_short_a_day_becomes_an_easy_run() -> None:
    slot = with_room_for_warmup(short_slot(TrainingStimulus.THRESHOLD, available=35))
    assert slot.intent.primary_stimulus is TrainingStimulus.AEROBIC_EASY
    assert generate(slot).duration_minutes <= 35
    # Juste assez de temps : séance gardée, échauffement complet.
    tight = generate(short_slot(TrainingStimulus.THRESHOLD, available=45))
    assert [block.duration_minutes for block in tight.blocks][0] == 20
    assert tight.duration_minutes == 45


@pytest.mark.parametrize("stimulus", [TrainingStimulus.AEROBIC_EASY, TrainingStimulus.RECOVERY])
def test_easy_runs_stay_in_one_piece(stimulus) -> None:
    session = generate(short_slot(stimulus))
    assert [block.phase for block in session.blocks] == ["main"]
    assert session.duration_minutes == 30


def test_strength_is_not_concerned() -> None:
    assert not has_warmup(TrainingStimulus.STRENGTH_LOWER_BODY)
    assert generate(short_slot(TrainingStimulus.STRENGTH_CORE)).duration_minutes <= 30
