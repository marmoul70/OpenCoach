"""Allures de travail resserrées et formats différents dans la semaine."""

from dataclasses import replace

import pytest

from opencoach.coaching.generation.service import WeeklyTrainingGenerationService
from opencoach.integrations.coros.workout_mapper import _work_pace_note
from opencoach.planning.sessions.generators.deterministic import (
    DeterministicSessionGenerator,
)
from opencoach.planning.sessions.prescription import (
    IntensityReference,
    build_intensity_prescription,
)
from opencoach.planning.sessions.prescription import intervals as iv
from opencoach.planning.sessions.variant_preferences import (
    VariantPreferences,
    using_preferences,
)
from opencoach.planning.stimulus.training import TrainingStimulus as S
from opencoach.planning.weekly.schedule_types import Weekday
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.training.session_execution.models import AssessmentStatus
from opencoach.training.session_execution.structure import (
    _CHRONO_TOLERANCE_PERCENT,
    _compare_range,
)

from test_session_intensity_prescription import snapshot
from test_weekly_generation_physiology_integration import (
    create_envelope,
    create_physiology,
    create_threshold_slot,
)


def _pace(stimulus, *, vma=15.0, work=None):
    target = build_intensity_prescription(
        stimulus=stimulus, physiology=snapshot(vma=vma), work_structure=work
    ).target_for(IntensityReference.VMA_PERCENT)
    return target.pace_fastest_seconds_per_km, target.pace_slowest_seconds_per_km


@pytest.mark.parametrize("vma", [9, 12, 15, 18, 21])
@pytest.mark.parametrize(
    "stimulus", [S.AEROBIC_ENDURANCE, S.THRESHOLD, S.VO2MAX, S.SPEED_DEVELOPMENT]
)
def test_work_paces_are_precise(stimulus, vma) -> None:
    fastest, slowest = _pace(stimulus, vma=vma)
    assert 9 <= slowest - fastest <= max(11, 0.035 * slowest)


def test_threshold_and_first_threshold_paces() -> None:
    assert _pace(S.AEROBIC_ENDURANCE) == pytest.approx((315, 325), abs=0.6)
    assert _pace(S.THRESHOLD) == pytest.approx((279, 289), abs=0.6)


def test_easy_paces_stay_wide() -> None:
    for stimulus in (S.AEROBIC_EASY, S.LONG_ENDURANCE):
        fastest, slowest = _pace(stimulus)
        assert slowest - fastest > 25


def _repeats(seconds):
    return iv.WorkStructure(
        structure_type=iv.WorkStructureType.INTERVALS,
        stimulus=S.VO2MAX,
        available_minutes=40,
        intervals=iv._repeat_variant(
            work_seconds=seconds, recovery_seconds=60, minimum=4, maximum=4
        )(2400),
        description="x",
    )


def test_longer_repetitions_are_slower() -> None:
    paces = [_pace(S.VO2MAX, work=_repeats(s))[0] for s in (30, 120, 240)]
    assert paces == sorted(paces) and len(set(paces)) == 3


def test_first_threshold_never_copies_the_key_session_format() -> None:
    threshold = create_threshold_slot()
    sv1 = replace(
        threshold,
        slot_id="sv1",
        day=Weekday.MONDAY,
        intent=replace(
            threshold.intent,
            primary_stimulus=S.AEROBIC_ENDURANCE,
            secondary_stimuli=(),
        ),
    )
    service = WeeklyTrainingGenerationService(
        session_generator=DeterministicSessionGenerator()
    )
    envelope = create_envelope(threshold)
    for phase in (TrainingPhase.BASE, TrainingPhase.BUILD, TrainingPhase.SPECIFIC):
        for index in range(1, 13):
            week = service.generate(
                envelope=replace(
                    envelope,
                    phase=phase,
                    phase_week_index=index,
                    session_slots=(sv1, threshold),
                ),
                physiology=create_physiology(),
            )
            first, second = (
                iv.work_seconds_of(s.proposal.work_structure.intervals)
                for s in week.sessions
            )
            assert first and not first & second, (phase, index)


def test_same_format_kept_when_nothing_else_fits() -> None:
    def build():
        return iv._first_fitting_variant(
            stimulus=S.THRESHOLD,
            variants=(iv._SV1_VARIANTS[0],),
            available_minutes=22,
            phase_week_index=1,
        )

    with using_preferences(VariantPreferences(week_formats=frozenset({600}))):
        assert build() is not None


def test_chrono_tolerance_keeps_the_verdict_fair() -> None:
    def status(actual):
        return _compare_range(
            key="work_duration", label="x", minimum=43, maximum=45, actual=actual,
            unit="s", partial_percent=10, measure_tolerance_percent=_CHRONO_TOLERANCE_PERCENT,
        ).status

    assert status(46.5) is AssessmentStatus.COMPLIANT
    assert status(48.5) is AssessmentStatus.PARTIAL


def test_watch_notes_give_the_pace_of_heart_rate_blocks() -> None:
    vma = {
        "reference": "vma_percent",
        "derived": {"pace_seconds_per_km": {"fastest": 315, "slowest": 325}},
    }
    work = {"intervals": [{}]}
    heart = {"reference": "heart_rate"}
    assert _work_pace_note({"intensity": {"targets": [heart, vma]}}, work) == (
        "Allure visée sur le plat : 5:15–5:25/km."
    )
    assert _work_pace_note({"intensity": {"targets": [vma]}}, work) is None
    assert _work_pace_note({"intensity": {"targets": [heart, vma]}}, {}) is None
