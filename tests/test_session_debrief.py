"""Débrief du coach : plafond de FC, contexte, comparaison et suite."""

from dataclasses import replace
from datetime import date, datetime, timedelta
from uuid import uuid4

import pytest

from opencoach.coaching.session_debrief import (
    DebriefContext,
    RepetitionSummary,
    build_session_debrief,
)
from opencoach.models import (
    Activity,
    ActivityDetail,
    ActivityStream,
    ActivityStreams,
    TrainingSession,
)
from opencoach.training.session_execution.analyzer import (
    analyze_session_execution,
)
from opencoach.training.session_execution.goal_analysis.models import (
    GoalComplianceStatus,
    GoalMetricAssessment,
    GoalType,
    MetricImportance,
    SessionGoalAnalysis,
)

DAY = date(2026, 12, 10)


def make_session(session_type="long_endurance", day=DAY, **values) -> TrainingSession:
    return TrainingSession(**{
        "id": uuid4(),
        "date": day,
        "type": session_type,
        "sport_type": "Run",
        "title": "Sortie longue",
        "description": "",
        "duration_minutes": 60,
        "intensity": "easy",
        "prescription": {
            "intensity": {"targets": [
                {"reference": "heart_rate", "minimum": 145, "maximum": 153, "unit": "bpm"},
            ]},
        },
        **values,
    })


def make_activity(**values) -> Activity:
    return Activity(**{
        "id": uuid4(),
        "provider": "coros",
        "provider_activity_id": "1",
        "name": "Sortie",
        "sport_type": "Course extérieure",
        "start_at": datetime(2026, 12, 10, 8),
        "moving_time_seconds": 3600,
        "distance_m": 10000.0,
        "elevation_gain_m": 20.0,
        "average_heart_rate": 140.0,
        **values,
    })


def make_detail(shares: dict[int, int]) -> ActivityDetail:
    """``shares`` : FC -> minutes passées à cette FC."""

    # Une vraie FC bouge toujours un peu : ±1 bpm (une valeur figée serait écartée comme peu fiable).
    heart_rates = [bpm + index % 2 for bpm, minutes in shares.items() for index in range(minutes * 6)]
    times = [index * 10 for index in range(len(heart_rates))]

    def stream(name, data):
        return ActivityStream(stream_type=name, data=data)

    return ActivityDetail(
        provider_activity_id="1",
        streams=ActivityStreams(
            time=stream("time", times),
            heartrate=stream("heartrate", heart_rates),
            velocity_smooth=stream("velocity_smooth", [2.8] * len(times)),
        ),
    )


def debrief(shares=None, session=None, activity=None, **context):
    session = session or make_session()
    activity = activity or make_activity()
    detail = make_detail(shares) if shares else None
    return build_session_debrief(
        session=session,
        activity=activity,
        assessment=analyze_session_execution(session, activity, detail),
        context=DebriefContext(**context),
    )


@pytest.mark.parametrize("session_type", ["long_endurance", "aerobic_easy", "recovery"])
def test_time_below_the_zone_is_not_a_fault(session_type):
    result = debrief({130: 30, 150: 25, 160: 5}, make_session(session_type))
    assert result.overall_status.value == "compliant"
    goal = result.goal_analysis
    assert "92 % du temps sous 153 bpm" in goal.debriefing
    assert "ce n'est pas un défaut" in goal.debriefing
    assert goal.attention_points == ()


def test_time_above_the_zone_still_counts():
    result = debrief({130: 20, 165: 40})
    assert result.overall_status.value == "non_compliant"
    assert "67 % du temps au-dessus de 153 bpm" in result.goal_analysis.debriefing
    assert "ralentis dès que tu passes 153 bpm" in result.goal_analysis.insights.next_step


def test_continuous_quality_session_keeps_its_lower_bound():
    result = debrief({130: 50, 150: 10}, make_session("threshold"))
    assert result.overall_status.value == "non_compliant"


@pytest.mark.parametrize(("activity", "weather", "word"), [
    (make_activity(elevation_gain_m=250.0), None, "Le relief explique"),
    (make_activity(), {"temperature_c": 27.0}, "La chaleur explique"),
])
def test_relief_or_heat_softens_the_verdict(activity, weather, word):
    result = debrief({130: 20, 165: 40}, activity=activity, weather=weather)
    assert result.overall_status.value == "partial"
    assert word in result.goal_analysis.debriefing
    assert "J'en tiens compte dans le verdict" in result.goal_analysis.debriefing


def test_verdict_claim_only_when_softened():
    result = debrief({130: 42, 165: 18}, activity=make_activity(elevation_gain_m=250.0))
    assert result.overall_status.value == "partial"
    assert "J'en tiens compte" not in result.goal_analysis.debriefing


def test_without_heart_rate_detail_the_average_is_used():
    goal = debrief().goal_analysis
    assert "FC moyenne de 140 bpm, sous le plafond prévu de 153 bpm" in goal.debriefing


def test_nothing_is_said_twice():
    result = debrief(
        {130: 20, 165: 40}, drift_percent=12.0, split_percent=6.0,
        feel_level=4, feel_label="Fatigué", energy_rating=2, pain_rating=2,
    )
    goal = result.goal_analysis
    said = [goal.debriefing, *goal.strengths, *goal.attention_points, *goal.insights.context]
    assert len(said) == len(set(said))
    assert not any("bpm" in text for text in goal.attention_points)
    assert any("Dérive cardiaque marquée (+12,0 %)" in text for text in goal.attention_points)
    # Accélérer alors que la FC est trop haute n'est pas un point fort.
    assert goal.strengths == ()
    assert "Peu d'énergie notée ce jour-là (2/5)." in goal.insights.context


def test_progress_against_similar_outings():
    similar = tuple(
        make_activity(start_at=datetime(2026, 12, 10, 8) - timedelta(days=7 * week), distance_m=9300.0)
        for week in (1, 2, 3)
    )
    unrelated = (
        make_activity(start_at=datetime(2026, 12, 1), sport_type="Vélo", distance_m=30000.0),
        make_activity(start_at=datetime(2026, 12, 2), elevation_gain_m=400.0),
        make_activity(start_at=datetime(2026, 12, 3), moving_time_seconds=9000),
    )
    text = debrief({140: 60}, recent_activities=similar + unrelated).goal_analysis.insights.comparison
    assert "tes 3 sorties comparables" in text
    assert "c'est un progrès" in text
    assert debrief({140: 60}, recent_activities=similar[:2]).goal_analysis.insights.comparison is None


def next_step(following, **context):
    return debrief({140: 60}, next_session=following, **context).goal_analysis.insights.next_step


def test_next_step_names_the_next_session():
    tomorrow = DAY + timedelta(days=1)
    easy = make_session("aerobic_easy", tomorrow, title="Endurance facile")
    assert next_step(easy) == (
        "Prochaine séance : « Endurance facile », vendredi 11 décembre. Reste sous 153 bpm."
    )
    key = make_session("vo2max", tomorrow, title="VMA courte")
    assert "séance clé" in next_step(key)
    assert "check-in" in next_step(key, pain_rating=2)
    assert "allégée" in next_step(key, feel_level=5, feel_label="Épuisé")
    long_run = make_activity(moving_time_seconds=7200)
    result = debrief({140: 60}, activity=long_run, next_session=key)
    assert "échauffe-toi longuement" in result.goal_analysis.insights.next_step
    assert next_step(None) is None


def interval_goal() -> SessionGoalAnalysis:
    def metric(key, status, target, actual, delta=0.0):
        return GoalMetricAssessment(
            key=key, label=key, importance=MetricImportance.PRIMARY, status=status,
            target_minimum=target, target_maximum=target, actual_value=actual,
            delta=delta, message=f"message {key}",
        )

    ok, bad = GoalComplianceStatus.OK, GoalComplianceStatus.NON_COMPLIANT
    return SessionGoalAnalysis(
        goal_type=GoalType.INTERVALS,
        objective="Fractionné",
        overall_status=bad,
        metrics=(
            metric("work_duration", bad, 100.0, 90.0, -10.0),
            metric("work_distance", ok, 400.0, 400.0),
            metric("repetition_count", ok, 8.0, 8.0),
        ),
        strengths=("message work_distance", "message repetition_count"),
        attention_points=("message work_duration",),
        debriefing="Texte chiffré.",
    )


def test_intervals_compare_with_the_last_same_format():
    session = make_session("vo2max", title="VMA")
    activity = make_activity()
    assessment = replace(
        analyze_session_execution(session, activity, None),
        goal_analysis=interval_goal(),
    )
    goal = build_session_debrief(
        session=session, activity=activity, assessment=assessment,
        context=DebriefContext(previous_repetitions=(
            RepetitionSummary(date(2026, 12, 3), 200.0, 1000.0, 220.0, 1000.0),
            RepetitionSummary(date(2026, 11, 26), 100.0, 400.0, 100.0, 400.0),
        )),
    ).goal_analysis
    assert goal.strengths == ("message work_distance",)
    assert goal.attention_points == ()
    assert "jeudi 26 novembre" in goal.insights.comparison
    assert "3'45/km" in goal.insights.comparison and "4'10/km" in goal.insights.comparison
    assert "retiens-toi" in goal.insights.next_step
