from dataclasses import dataclass

from opencoach.models import WellnessDay

from .models import ReadinessBaseline


@dataclass(frozen=True)
class MetricComparison:
    """Comparaison d'une métrique du jour avec sa baseline."""

    current: float | None
    baseline: float | None

    absolute_delta: float | None
    percent_delta: float | None

    reliable: bool


@dataclass(frozen=True)
class ReadinessComparison:
    """Écarts physiologiques entre aujourd'hui et la baseline."""

    hrv: MetricComparison
    resting_hr: MetricComparison
    sleep_seconds: MetricComparison
    sleep_score: MetricComparison
    # VFC moyenne des 7 derniers jours (nuit comprise) face à la norme :
    # une nuit seule est bruitée (Plews, Altini), la tendance compte d'abord.
    hrv_week: MetricComparison | None = None


# Nuits mesurées sur 7 jours pour que la moyenne compte.
HRV_WEEK_DAYS = 7
HRV_WEEK_MIN_NIGHTS = 4


def compare_with_baseline(
    current: WellnessDay,
    baseline: ReadinessBaseline,
    recent_days: list[WellnessDay] | tuple[WellnessDay, ...] = (),
) -> ReadinessComparison:
    """Compare les métriques du jour aux baselines personnelles.

    ``recent_days`` : jours précédents, pour la moyenne de VFC sur 7 jours.
    """

    return ReadinessComparison(
        hrv_week=_hrv_week(current, baseline, recent_days),
        hrv=_compare_metric(
            current=(
                float(current.hrv)
                if current.hrv is not None
                else None
            ),
            baseline=baseline.hrv.median,
            reliable=baseline.hrv.reliable,
        ),
        resting_hr=_compare_metric(
            current=(
                float(current.resting_hr)
                if current.resting_hr is not None
                else None
            ),
            baseline=baseline.resting_hr.median,
            reliable=baseline.resting_hr.reliable,
        ),
        sleep_seconds=_compare_metric(
            current=(
                float(current.sleep_seconds)
                if current.sleep_seconds is not None
                else None
            ),
            baseline=baseline.sleep_seconds.median,
            reliable=baseline.sleep_seconds.reliable,
        ),
        sleep_score=_compare_metric(
            current=(
                float(current.sleep_score)
                if current.sleep_score is not None
                else None
            ),
            baseline=baseline.sleep_score.median,
            reliable=baseline.sleep_score.reliable,
        ),
    )


def _hrv_week(
    current: WellnessDay,
    baseline: ReadinessBaseline,
    recent_days,
) -> MetricComparison | None:
    if current.hrv is None:
        return None
    start = current.date.toordinal() - (HRV_WEEK_DAYS - 1)
    values = [float(current.hrv)] + [
        float(day.hrv)
        for day in recent_days
        if day.hrv is not None
        and start <= day.date.toordinal() < current.date.toordinal()
    ]
    if len(values) < HRV_WEEK_MIN_NIGHTS:
        return None
    return _compare_metric(
        current=round(sum(values) / len(values), 1),
        baseline=baseline.hrv.median,
        reliable=baseline.hrv.reliable,
    )


def _compare_metric(
    *,
    current: float | None,
    baseline: float | None,
    reliable: bool,
) -> MetricComparison:
    if (
        current is None
        or baseline is None
        or baseline == 0
    ):
        return MetricComparison(
            current=current,
            baseline=baseline,
            absolute_delta=None,
            percent_delta=None,
            reliable=False,
        )

    absolute_delta = (
        current - baseline
    )

    percent_delta = (
        absolute_delta
        / baseline
        * 100
    )

    return MetricComparison(
        current=current,
        baseline=baseline,
        absolute_delta=round(
            absolute_delta,
            2,
        ),
        percent_delta=round(
            percent_delta,
            1,
        ),
        reliable=reliable,
    )
