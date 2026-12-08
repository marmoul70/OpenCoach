"""Score de forme progressif : il suit la récupération COROS et varie
avec les mesures, même quand aucune n'est en alerte."""

from datetime import date

from opencoach.config import load_threshold_settings
from opencoach.models import WellnessDay
from opencoach.readiness import (
    MetricComparison,
    ReadinessComparison,
    calculate_daily_readiness,
)


def _metric(current, baseline, delta, reliable=True):
    return MetricComparison(
        current=current,
        baseline=baseline,
        absolute_delta=None,
        percent_delta=delta,
        reliable=reliable,
    )


def _comparison(*, hrv=0.0, resting=0.0, sleep_hours=7.5, sleep_score=82.0):
    return ReadinessComparison(
        hrv=_metric(50.0, 50.0, hrv),
        resting_hr=_metric(50.0, 50.0, resting),
        sleep_seconds=_metric(sleep_hours * 3600, 27000.0, 0.0),
        sleep_score=_metric(sleep_score, 80.0, 0.0),
    )


def _day(ctl=50.0, atl=48.0):
    return WellnessDay(
        provider="coros",
        date=date(2026, 12, 8),
        fitness_ctl=ctl,
        fatigue_atl=atl,
    )


def _score(comparison=None, day=None, coros=None):
    return calculate_daily_readiness(
        current=day or _day(),
        comparison=comparison or _comparison(),
        thresholds=load_threshold_settings().readiness,
        coros_recovery_percent=coros,
    )


def test_score_follows_coros_recovery():
    full = _score(coros=100)
    partial = _score(coros=82)

    assert partial.score < full.score
    # 70 % COROS + 30 % mesures : à 82 % de récupération avec de bonnes
    # mesures, le score reste proche de COROS.
    assert 82 <= partial.score <= 90


def test_coros_recovery_signal_is_reported():
    result = _score(coros=82)
    signal = next(s for s in result.signals if s.metric == "coros_recovery")

    assert signal.level == "normal"
    assert signal.current_value == 82


def test_low_coros_recovery_is_a_warning_never_critical():
    result = _score(coros=35)
    signal = next(s for s in result.signals if s.metric == "coros_recovery")

    assert signal.level == "warning"
    assert result.critical_count == 0
    assert result.score < 50


def test_score_varies_without_any_alert():
    rested = _score(_comparison(hrv=12.0, resting=-6.0, sleep_hours=8.5, sleep_score=92.0))
    average = _score(_comparison(hrv=-6.0, resting=4.0, sleep_hours=6.6, sleep_score=72.0))

    assert rested.warning_count == average.warning_count == 0
    assert rested.score > average.score
    assert average.score < 100


def test_without_coros_and_without_measures_score_stays_at_100():
    empty = ReadinessComparison(
        hrv=_metric(None, None, None, reliable=False),
        resting_hr=_metric(None, None, None, reliable=False),
        sleep_seconds=_metric(None, None, None, reliable=False),
        sleep_score=_metric(None, None, None, reliable=False),
    )
    result = _score(empty, WellnessDay(provider="coros", date=date(2026, 12, 8)))

    assert result.score == 100.0
