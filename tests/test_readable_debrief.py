"""Durées du débrief écrites comme on les dit."""

import pytest

from opencoach.training.session_execution.goal_analysis.feedback import _build_intervals_debriefing
from opencoach.training.session_execution.goal_analysis.models import (
    GoalComplianceStatus,
    GoalMetricAssessment,
    MetricImportance,
)
from opencoach.training.session_execution.readable import (
    readable_decimal,
    readable_minutes,
    readable_seconds,
    rewrite_stored_text,
)


@pytest.mark.parametrize(("seconds", "text"), [
    (38.4, "38 s"), (59.7, "1 min"), (60, "1 min"), (93.2, "1 min 33"), (300.0, "5 min"), (3900, "1 h 05"),
])
def test_seconds(seconds, text):
    assert readable_seconds(seconds) == text


def test_minutes_and_decimals():
    assert [readable_minutes(value) for value in (45, 120, 127)] == ["45 min", "2 h", "2 h 07"]
    assert [readable_decimal(value) for value in (2.34, 5.0, 10)] == ["2,3", "5", "10"]


def test_stored_text_is_rewritten():
    assert rewrite_stored_text(
        "Structure de séance : 4/4 répétitions, récupérations de 60.0 s pour 60 s prévues. "
        "L'intensité est correctement respectée : 300.0 s de moyenne pour une cible de 300.0 s. "
        "La série est régulière."
    ) == (
        "Structure de séance : 4/4 répétitions, récupérations de 1 min, comme prévu. "
        "Tes répétitions ont duré 5 min en moyenne, comme prévu. La série est régulière."
    )
    assert rewrite_stored_text("127 min pour 140 min prescrites, 2.3 % de dispersion.") == (
        "2 h 07 pour 2 h 20 prescrites, 2,3 % de dispersion."
    )
    for kept in ("Trop vite de 15 s/km.", "1 min 33 au lieu de 1 min 40.", "4:44 /km, 153 bpm, 58 min."):
        assert rewrite_stored_text(kept) == kept


def metric(key, actual, target, status=GoalComplianceStatus.OK):
    return GoalMetricAssessment(
        key=key, label=key, importance=MetricImportance.PRIMARY, status=status,
        target_minimum=target, target_maximum=target, unit="s", actual_value=actual,
        delta=actual - target, delta_percent=(actual - target) / target * 100, message="",
    )


def test_new_interval_debrief():
    text = _build_intervals_debriefing(
        overall_status=GoalComplianceStatus.ATTENTION,
        metrics=(
            metric("repetition_count", 4, 4),
            metric("recovery_duration", 70.2, 60),
            metric("work_duration", 93.4, 100, GoalComplianceStatus.ATTENTION),
        ),
    )
    assert text == (
        "Structure de séance : 4/4 répétitions, récupérations de 1 min 10 au lieu de 1 min. "
        "Les fractions ont été courues en 1 min 33 de moyenne au lieu de 1 min 40, soit environ 6,6 % trop vite."
    )
    # Déjà lisible : la réécriture des anciens textes n'y touche pas.
    assert rewrite_stored_text(text) == text


def test_old_weekly_debrief_text_is_rewritten() -> None:
    from opencoach.training.session_execution.readable import rewrite_stored_text

    assert rewrite_stored_text(
        "Temps réalisé : 334.48 min sur 315 min prévues (106 %). "
        "Charge réalisée : 615.0 sur 749.5 prévue (82 %)."
    ) == (
        "Temps réalisé : 5 h 34 sur 5 h 15 prévues (106 %). "
        "Charge réalisée : 615 sur 750 prévue (82 %)."
    )
