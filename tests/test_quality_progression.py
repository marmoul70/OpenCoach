"""Les séances de qualité montent en charge ; la veille d'une grosse sortie reste facile."""

from dataclasses import dataclass

from opencoach.planning.sessions.prescription.intervals import (
    build_work_structure,
)
from opencoach.planning.sessions.variant_preferences import (
    VariantPreferences,
    using_preferences,
)
from opencoach.planning.stimulus.training import TrainingStimulus as S
from opencoach.planning.trajectory.service import _protect_long_run_eve
from opencoach.planning.weekly.schedule_types import Weekday
from opencoach.planning.weekly.training_envelope import TrainingPhase
from test_trail_rotation import _slot


def _structure(stimulus, done, minutes=45, week=1):
    preferences = VariantPreferences.of(
        recent_sessions={stimulus.value: done} if done else {}
    )
    with using_preferences(preferences):
        return build_work_structure(
            stimulus=stimulus,
            phase=TrainingPhase.BUILD,
            available_minutes=minutes,
            phase_week_index=week,
        )


def test_wall_sit_circuit_climbs_one_step_per_circuit_done() -> None:
    steps = []
    for done in range(7):
        circuit = _structure(S.UPHILL_STRENGTH_ENDURANCE, done).circuit
        steps.append((circuit.repetitions, circuit.steps[0].duration_seconds))
    assert steps == [
        (8, 45), (10, 45), (8, 60), (10, 60), (12, 60), (12, 60), (12, 60)
    ]


def test_circuit_still_fits_in_the_available_time() -> None:
    circuit = _structure(S.UPHILL_STRENGTH_ENDURANCE, 4, minutes=20).circuit
    assert circuit.total_duration_seconds <= 20 * 60


def test_repetitions_start_low_and_never_go_down() -> None:
    for stimulus in (S.THRESHOLD, S.VO2MAX, S.UPHILL_STRENGTH, S.DOWNHILL_SPECIFICITY):
        for week in range(1, 8):
            work = [
                sum(i.total_work_seconds for i in _structure(stimulus, done, week=week).intervals)
                for done in range(5)
            ]
            assert work == sorted(work), (stimulus, week, work)
            assert work[3] == work[4]
    counts = [
        _structure(S.UPHILL_STRENGTH, done).intervals[0].repetitions
        for done in range(4)
    ]
    assert counts == [6, 7, 8, 10]


@dataclass(frozen=True)
class _Envelope:
    session_slots: tuple
    long_endurance_reference_minutes: float | None = 180
    long_run_elevation_gain_m: float | None = 1000
    notes: tuple = ()


@dataclass(frozen=True)
class _Coaching:
    envelope: _Envelope


def _protected(slots, days, **options):
    result = _protect_long_run_eve(
        _Coaching(_Envelope(tuple(slots), **options)), available_days=days
    )
    return {
        (slot.day, slot.intent.primary_stimulus)
        for slot in result.envelope.session_slots
    }


_WEEK = (
    _slot(Weekday.MONDAY, S.AEROBIC_EASY),
    _slot(Weekday.WEDNESDAY, S.AEROBIC_EASY),
    _slot(Weekday.SATURDAY, S.UPHILL_STRENGTH_ENDURANCE),
    _slot(Weekday.SUNDAY, S.LONG_ENDURANCE),
)
_DAYS = (Weekday.MONDAY, Weekday.WEDNESDAY, Weekday.SATURDAY, Weekday.SUNDAY)


def test_circuit_is_swapped_away_from_the_eve() -> None:
    assert (Weekday.SATURDAY, S.AEROBIC_EASY) in _protected(_WEEK, _DAYS)
    assert (Weekday.SATURDAY, S.UPHILL_STRENGTH_ENDURANCE) not in _protected(
        _WEEK, _DAYS
    )


def test_eve_becomes_easy_when_no_other_day_is_possible() -> None:
    slots = (
        _slot(Weekday.SATURDAY, S.THRESHOLD),
        _slot(Weekday.SUNDAY, S.LONG_ENDURANCE),
    )
    days = (Weekday.SATURDAY, Weekday.SUNDAY)
    assert (Weekday.SATURDAY, S.AEROBIC_EASY) in _protected(slots, days)


def test_short_long_run_changes_nothing() -> None:
    assert (Weekday.SATURDAY, S.UPHILL_STRENGTH_ENDURANCE) in _protected(
        _WEEK,
        _DAYS,
        long_endurance_reference_minutes=90,
        long_run_elevation_gain_m=200,
    )


def test_moved_session_never_lands_the_day_after_the_long_run() -> None:
    """Lundi suit la sortie longue du dimanche : la séance dure n'y va pas."""

    slots = (
        _slot(Weekday.MONDAY, S.AEROBIC_EASY),
        _slot(Weekday.WEDNESDAY, S.THRESHOLD),
        _slot(Weekday.SATURDAY, S.UPHILL_STRENGTH_ENDURANCE),
        _slot(Weekday.SUNDAY, S.LONG_ENDURANCE),
    )
    result = _protected(slots, _DAYS)
    assert (Weekday.MONDAY, S.AEROBIC_EASY) in result
    assert (Weekday.SATURDAY, S.AEROBIC_EASY) in result


def test_first_downhill_session_is_the_gentlest() -> None:
    for week in range(1, 6):
        with using_preferences(VariantPreferences.of(recent_sessions={})):
            structure = build_work_structure(
                stimulus=S.DOWNHILL_SPECIFICITY,
                phase=TrainingPhase.SPECIFIC,
                available_minutes=30,
                phase_week_index=week,
                long_descents=True,
            )
        assert sum(i.total_work_seconds for i in structure.intervals) <= 10 * 60
