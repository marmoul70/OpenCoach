"""Séances à répétitions : rotation, travail utile, allures et durée (revue du 2027-01-01)."""

from datetime import date, timedelta

import pytest

from opencoach.planning.sessions.duration import lengthen_established_quality
from opencoach.planning.sessions.prescription.intervals import build_work_structure
from opencoach.planning.sessions.prescription.physiological import INTENSITY_POLICIES, _work_center
from opencoach.planning.sessions.variant_preferences import VariantPreferences, using_preferences
from opencoach.planning.stimulus.training import TrainingStimulus as S
from opencoach.planning.weekly.schedule_types import Weekday
from opencoach.planning.weekly.training_envelope import TrainingPhase as P
from opencoach.planning.weekly.week_number import continuous_week_number
from test_trail_rotation import _slot


def _build(stimulus, phase, week, minutes=25, done=0):
    with using_preferences(VariantPreferences.of(recent_sessions={stimulus.value: done})):
        return build_work_structure(
            stimulus=stimulus, phase=phase, available_minutes=minutes, phase_week_index=week
        )


def _work_minutes(structure):
    return sum(interval.total_work_seconds for interval in structure.intervals) / 60


def test_week_number_never_repeats_parity_at_new_year() -> None:
    monday = date(2026, 1, 5)
    for _ in range(600):
        following = monday + timedelta(days=7)
        assert continuous_week_number(following) == continuous_week_number(monday) + 1
        monday = following
    assert continuous_week_number(date(2026, 6, 10)) == date(2026, 6, 10).isocalendar().week


@pytest.mark.parametrize("stimulus", [S.VO2MAX, S.THRESHOLD])
@pytest.mark.parametrize("phase", [P.BASE, P.BUILD, P.SPECIFIC])
@pytest.mark.parametrize("minutes", [25, 35])
def test_never_twice_the_same_form_in_a_row(stimulus, phase, minutes) -> None:
    forms = [_build(stimulus, phase, week, minutes).description for week in range(1, 12)]
    assert all(one != two for one, two in zip(forms, forms[1:]))


def test_even_the_first_vo2max_session_has_enough_work() -> None:
    for week in range(1, 9):
        assert _work_minutes(_build(S.VO2MAX, P.BASE, week)) >= 7.5
        assert _work_minutes(_build(S.VO2MAX, P.BUILD, week)) >= 9
        assert _work_minutes(_build(S.THRESHOLD, P.BASE, week)) >= 15


def test_specific_phase_uses_long_vo2max_repetitions() -> None:
    for week in range(1, 9):
        structure = _build(S.VO2MAX, P.SPECIFIC, week, 35, done=3)
        assert max(interval.work_seconds for interval in structure.intervals) >= 120
        assert _work_minutes(structure) >= 15


def test_vo2max_pace_follows_length_and_rest() -> None:
    policy = INTENSITY_POLICIES[S.VO2MAX]
    centers = {}
    for week in range(1, 8):
        structure = _build(S.VO2MAX, P.BUILD, week)
        centers[structure.description.split(" : ")[0]] = _work_center(S.VO2MAX, policy, structure)
    assert centers["30/30"] == 102.5
    assert centers["45/15"] == centers["1 min 30 / 1 min"] == 100
    assert centers["3 min / 2 min"] == centers["Pyramide"] == 95
    assert centers["4 min / 3 min"] == 93


def test_speed_volume_keeps_growing_after_four_weeks() -> None:
    forms = [_build(S.SPEED_DEVELOPMENT, P.BASE, week, 30, done=9).description for week in range(1, 8)]
    assert len(set(forms)) == 7
    # Séances manquées : on reprend la forme suivante, pas celle du calendrier.
    assert _build(S.SPEED_DEVELOPMENT, P.BASE, 4, 30, done=0).description.startswith("8 × 100 m")


def _lengthened(done, weekly):
    slots = (
        _slot(Weekday.TUESDAY, S.THRESHOLD),
        _slot(Weekday.THURSDAY, S.AEROBIC_EASY),
        _slot(Weekday.SUNDAY, S.LONG_ENDURANCE),
    )
    result = lengthen_established_quality(
        slots=slots,
        recent_sessions={"threshold": done},
        reference_weekly_duration_minutes=weekly,
        long_endurance_reference_minutes=100,
    )
    return result[0] != slots[0], result[1:] == slots[1:]


def test_established_threshold_gets_longer_without_touching_the_long_run() -> None:
    assert _lengthened(3, 300) == (True, True)
    assert _lengthened(2, 300) == (False, True)
    assert _lengthened(3, 120) == (False, True)
