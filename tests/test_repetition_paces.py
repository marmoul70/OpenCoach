"""Débrief répétition par répétition, à partir des tours de la montre."""

import pytest

from opencoach.coaching.repetition_paces import review_repetitions
from opencoach.coaching.session_debrief import DebriefContext, build_session_debrief
from opencoach.models import (
    ActivityDetail,
    ActivityInterval,
    ActivityStream,
    ActivityStreams,
)
from opencoach.training.session_execution.analyzer import analyze_session_execution
from opencoach.training.session_execution.interval_detection import detect_repetitions
from opencoach.training.session_execution.interval_prescription import (
    parse_structured_session_prescription,
)
from opencoach.training.session_execution.status import AssessmentStatus

from test_session_debrief import make_activity, make_session


def session(*intervals, fastest=315, slowest=325):
    intervals = intervals or ((2, 600, 120),)
    return make_session(
        "aerobic_endurance",
        duration_minutes=40,
        prescription={
            "intensity": {"targets": [
                {"reference": "heart_rate", "minimum": 145, "maximum": 153, "unit": "bpm"},
                {"reference": "vma_percent", "minimum": 73.8, "maximum": 76.2, "unit": "% VMA",
                 "derived": {"pace_seconds_per_km": {"fastest": fastest, "slowest": slowest}}},
            ]},
            "work_structure": {
                "type": "intervals",
                "stimulus": "aerobic_endurance",
                "intervals": [
                    {"repetitions": count, "work_duration": work, "work_unit": "seconds",
                     "recovery_duration": rest, "recovery_unit": "seconds"}
                    for count, work, rest in intervals
                ],
            },
        },
    )


def detail(*laps, grade=1.0):
    """``laps`` : (secondes, allure en s/km, FC)."""

    intervals, start = [], 0
    for seconds, pace, rate in laps:
        intervals.append(ActivityInterval(
            provider_interval_id=None, interval_type="LAP", label=None,
            start_index=start, end_index=start + seconds,
            start_time_seconds=start, end_time_seconds=start + seconds,
            distance_m=seconds / pace * 1000, moving_time_seconds=seconds,
            average_heart_rate=rate,
        ))
        start += seconds
    speeds = [3.0] * (start + 1)
    return ActivityDetail(
        provider_activity_id="1",
        intervals=tuple(intervals),
        streams=ActivityStreams(
            time=ActivityStream("time", tuple(range(start + 1))),
            velocity_smooth=ActivityStream("velocity_smooth", tuple(speeds)),
            grade_adjusted_speed=ActivityStream(
                "grade_adjusted_speed", tuple(speed * grade for speed in speeds)
            ),
        ),
    )


WARMUP, REST, COOLDOWN = (600, 370, 135), (120, 420, 140), (480, 390, 138)


def test_warmup_as_long_as_a_repetition_is_not_one() -> None:
    laps = detail(WARMUP, (600, 320, 148), REST, (600, 322, 151), COOLDOWN)
    (prescription,) = parse_structured_session_prescription(session()).interval_sets
    found = detect_repetitions(laps, prescription).repetitions
    assert [item.start_time_seconds for item in found] == [600, 1320]

    review = review_repetitions(session(), laps)
    assert [(row.pace, row.status, row.heart_rate) for row in review.rows] == [
        (320, "in", 148), (322, "in", 151),
    ]
    assert "Tes 2 répétitions sont dans la cible." == review.summary


def test_fade_is_explained() -> None:
    review = review_repetitions(
        session((4, 300, 60)),
        detail(WARMUP, *[lap for pace in (305, 318, 324, 341)
                         for lap in ((300, pace, 150), (60, 420, 140))]),
    )
    assert [(row.status, row.gap) for row in review.rows] == [
        ("fast", -10), ("in", 0), ("in", 0), ("slow", 16),
    ]
    assert review.advice.startswith("Départ trop rapide")
    assert "5:20/km" in review.advice


@pytest.mark.parametrize(("pace", "rate", "words", "missed"), [
    (300, 150, "bon signe", False),
    (300, 165, "Retiens-toi", True),
    (340, 151, "l'effort était là", False),
    (340, 130, "installe-toi à 5:20/km", True),
])
def test_heart_rate_explains_the_pace(pace, rate, words, missed) -> None:
    review = review_repetitions(
        session(), detail(WARMUP, (600, pace, rate), REST, (600, pace, rate), COOLDOWN)
    )
    assert words in review.advice
    assert review.missed is missed


def test_relief_and_heat_are_taken_into_account() -> None:
    laps = (WARMUP, (600, 340, 150), REST, (600, 340, 150))
    hilly = review_repetitions(session(), detail(*laps, grade=1.06))
    assert {row.status for row in hilly.rows} == {"in"}
    assert hilly.rows[0].flat_pace == 321
    laps = (WARMUP, (600, 331, 150), REST, (600, 331, 150))
    assert review_repetitions(session(), detail(*laps)).rows[0].status == "slow"
    hot = review_repetitions(session(), detail(*laps), temperature_c=26)
    assert hot.rows[0].status == "in"
    assert "chaud" in hot.summary


def test_pyramid_and_shortened_session() -> None:
    pyramid = session((1, 360, 90), (1, 480, 120), (1, 360, 90))
    done = detail(WARMUP, (360, 320, 150), (90, 420, 140), (480, 320, 150), (120, 420, 140), (360, 320, 150))
    assert [row.seconds for row in review_repetitions(pyramid, done).rows] == [360, 480, 360]
    short = review_repetitions(
        session((4, 300, 60)), detail(WARMUP, (300, 320, 150), (60, 420, 140), (300, 320, 150), (700, 390, 140))
    )
    assert len(short.rows) == 2


def test_nothing_is_invented() -> None:
    # Tours au kilomètre : ce ne sont pas les étapes de la séance.
    assert review_repetitions(session(), detail(*[(330, 330, 145)] * 8)) is None
    assert review_repetitions(session(), None) is None
    without_pace = session()
    without_pace.prescription["intensity"]["targets"].pop()
    assert review_repetitions(without_pace, detail(WARMUP, (600, 320, 148), REST, (600, 320, 148))) is None


def _debrief(pace, rate):
    planned = session()
    laps = detail(WARMUP, (600, pace, rate), REST, (600, pace, rate), COOLDOWN)
    activity = make_activity(moving_time_seconds=2400)
    return build_session_debrief(
        session=planned,
        activity=activity,
        assessment=analyze_session_execution(planned, activity, laps),
        context=DebriefContext(repetitions=review_repetitions(planned, laps)),
    )


def test_debrief_carries_the_repetitions_and_one_advice() -> None:
    good = _debrief(320, 150)
    assert good.overall_status is AssessmentStatus.COMPLIANT
    insights = good.goal_analysis.insights
    assert len(insights.to_dict()["repetitions"]["rows"]) == 2
    assert insights.next_step.startswith("Allure tenue")
    # Durées respectées mais effort bien trop fort : plus « conforme ».
    assert _debrief(295, 168).overall_status is AssessmentStatus.PARTIAL
