from opencoach.config import ReadinessThresholds
from opencoach.models import WellnessDay

from .comparison import MetricComparison, ReadinessComparison
from .models import (
    DailyReadiness,
    ReadinessLevel,
    ReadinessSignal,
)


# Part de la récupération COROS dans la base du score, quand elle est
# connue pour le jour même ; le reste vient des mesures physiologiques.
COROS_RECOVERY_WEIGHT = 0.7

# En dessous de ce pourcentage, la récupération COROS devient une alerte
# (jamais critique : elle pèse déjà fortement dans la base du score).
COROS_RECOVERY_WARNING_PERCENT = 50.0

# Les alertes des mesures pèsent déjà dans la base progressive : seule
# la moitié des pénalités configurées leur est retirée en plus. Le
# contexte subjectif (ressenti) garde les pénalités entières.
PHYSIOLOGY_PENALTY_FACTOR = 0.5

# Poids de chaque mesure dans la note physiologique continue.
_PHYSIOLOGY_WEIGHTS = {
    "hrv": 0.30,
    "resting_hr": 0.25,
    "sleep_duration": 0.15,
    "sleep_score": 0.15,
    "training_load": 0.15,
}


def calculate_daily_readiness(
    *,
    current: WellnessDay,
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
    coros_recovery_percent: float | None = None,
    coros_recovery_note: str | None = None,
    coros_recovery_source: str = "COROS",
) -> DailyReadiness:
    """Calcule l'état de disponibilité quotidien.

    Le score part d'une base progressive : la récupération COROS du jour
    (70 %) mêlée à une note continue des mesures (VFC, FC repos, sommeil,
    équilibre de charge). Chaque alerte retire ensuite la moitié de la
    pénalité configurée et une
    alerte critique plafonne le score. Sans récupération COROS, la base
    est la note des mesures seule ; sans aucune mesure notable, 100.
    """

    signals = [
        _evaluate_hrv(
            comparison,
            thresholds,
        ),
        _evaluate_resting_hr(
            comparison,
            thresholds,
        ),
        _evaluate_sleep_duration(
            comparison,
            thresholds,
        ),
        _evaluate_sleep_score(
            comparison,
            thresholds,
        ),
        _evaluate_training_load(
            current,
            thresholds,
        ),
    ]

    if coros_recovery_percent is not None:
        # En tête : c'est la part principale du score.
        signals.insert(
            0,
            _evaluate_coros_recovery(coros_recovery_percent, coros_recovery_note, coros_recovery_source),
        )

    warning_count = sum(
        signal.level == "warning"
        for signal in signals
    )

    critical_count = sum(
        signal.level == "critical"
        for signal in signals
    )

    score = _base_score(
        current=current,
        comparison=comparison,
        thresholds=thresholds,
        coros_recovery_percent=coros_recovery_percent,
    )

    score -= (
        warning_count
        * thresholds.penalties.warning
        * PHYSIOLOGY_PENALTY_FACTOR
    )

    score -= (
        critical_count
        * thresholds.penalties.critical
        * PHYSIOLOGY_PENALTY_FACTOR
    )

    score = max(
        0.0,
        min(
            100.0,
            score,
        ),
    )

    if critical_count >= 2:
        score = min(
            score,
            thresholds.score.multiple_critical_cap,
        )

    elif critical_count == 1:
        score = min(
            score,
            thresholds.score.single_critical_cap,
        )

    score = round(
        score,
        1,
    )

    level = _score_to_level(
        score,
        thresholds,
    )

    constraints = _build_training_constraints(
        level=level,
        signals=signals,
    )

    training_balance = None

    if (
        current.fitness_ctl is not None
        and current.fatigue_atl is not None
    ):
        training_balance = round(
            current.fitness_ctl
            - current.fatigue_atl,
            2,
        )

    return DailyReadiness(
        score=score,
        level=level,
        signals=tuple(signals),
        warning_count=warning_count,
        critical_count=critical_count,
        training_constraints=tuple(
            constraints
        ),
        fitness_ctl=current.fitness_ctl,
        fatigue_atl=current.fatigue_atl,
        training_balance=training_balance,
    )


def _evaluate_hrv(
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
) -> ReadinessSignal:
    metric = comparison.hrv

    if (
        not metric.reliable
        or metric.percent_delta is None
    ):
        return ReadinessSignal(
            metric="hrv",
            level="unavailable",
            reason=(
                "Norme de VFC insuffisante "
                "ou mesure indisponible."
            ),
            current_value=metric.current,
            reference_value=metric.baseline,
        )

    night_level = _hrv_level(metric.percent_delta, thresholds)
    week = comparison.hrv_week
    if week is None or not week.reliable or week.percent_delta is None:
        return ReadinessSignal(
            metric="hrv",
            level=night_level,
            reason=(
                f"VFC {_signed(metric.percent_delta)} % "
                "par rapport à ta norme."
            ),
            current_value=metric.current,
            reference_value=metric.baseline,
        )

    # La moyenne des 7 jours décide ; une nuit très basse alors que la
    # semaine est normale reste un point à surveiller.
    level = _hrv_level(week.percent_delta, thresholds)
    if level == "normal" and night_level == "critical":
        level = "warning"
    return ReadinessSignal(
        metric="hrv",
        level=level,
        reason=(
            f"VFC des 7 derniers jours {_signed(week.percent_delta)} % "
            f"par rapport à ta norme (cette nuit {_signed(metric.percent_delta)} %)."
        ),
        current_value=metric.current,
        reference_value=metric.baseline,
    )


def _hrv_level(percent_delta: float, thresholds: ReadinessThresholds) -> str:
    if percent_delta <= thresholds.hrv.critical_percent:
        return "critical"
    if percent_delta <= thresholds.hrv.warning_percent:
        return "warning"
    return "normal"


def _evaluate_resting_hr(
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
) -> ReadinessSignal:
    metric = comparison.resting_hr

    if (
        not metric.reliable
        or metric.percent_delta is None
    ):
        return ReadinessSignal(
            metric="resting_hr",
            level="unavailable",
            reason=(
                "Baseline FC repos insuffisante "
                "ou mesure indisponible."
            ),
            current_value=metric.current,
            reference_value=metric.baseline,
        )

    if (
        metric.percent_delta
        >= thresholds.resting_hr.critical_percent
    ):
        level = "critical"

    elif (
        metric.percent_delta
        >= thresholds.resting_hr.warning_percent
    ):
        level = "warning"

    else:
        level = "normal"

    return ReadinessSignal(
        metric="resting_hr",
        level=level,
        reason=(
            f"FC repos {_signed(metric.percent_delta)} % "
            "par rapport à ta norme."
        ),
        current_value=metric.current,
        reference_value=metric.baseline,
    )


def _evaluate_sleep_duration(
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
) -> ReadinessSignal:
    metric = comparison.sleep_seconds

    if metric.current is None:
        return ReadinessSignal(
            metric="sleep_duration",
            level="unavailable",
            reason="Durée de sommeil indisponible.",
        )

    current_hours = (
        metric.current
        / 3600
    )

    critical = (
        current_hours
        <= thresholds.sleep_duration.critical_hours
    )

    warning = (
        current_hours
        <= thresholds.sleep_duration.warning_hours
    )

    if (
        metric.reliable
        and metric.percent_delta is not None
    ):
        critical = (
            critical
            or metric.percent_delta
            <= thresholds.sleep_duration.critical_percent
        )

        warning = (
            warning
            or metric.percent_delta
            <= thresholds.sleep_duration.warning_percent
        )

    if critical:
        level = "critical"

    elif warning:
        level = "warning"

    else:
        level = "normal"

    return ReadinessSignal(
        metric="sleep_duration",
        level=level,
        reason=(
            f"Sommeil {_duration(current_hours)}"
            + (
                (
                    f", {_signed(metric.percent_delta)} % "
                    "par rapport à ta norme."
                )
                if metric.percent_delta is not None
                else "."
            )
        ),
        current_value=metric.current,
        reference_value=metric.baseline,
    )


def _evaluate_sleep_score(
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
) -> ReadinessSignal:
    metric = comparison.sleep_score

    if metric.current is None:
        return ReadinessSignal(
            metric="sleep_score",
            level="unavailable",
            reason="Score de sommeil indisponible.",
        )

    if (
        metric.current
        <= thresholds.sleep_score.critical_value
    ):
        level = "critical"

    elif (
        metric.current
        <= thresholds.sleep_score.warning_value
    ):
        level = "warning"

    else:
        level = "normal"

    return ReadinessSignal(
        metric="sleep_score",
        level=level,
        reason=(
            f"Score de sommeil : "
            f"{metric.current:.0f}."
        ),
        current_value=metric.current,
        reference_value=metric.baseline,
    )


def _evaluate_training_load(
    current: WellnessDay,
    thresholds: ReadinessThresholds,
) -> ReadinessSignal:
    if (
        current.fitness_ctl is None
        or current.fatigue_atl is None
    ):
        return ReadinessSignal(
            metric="training_load",
            level="unavailable",
            reason=(
                "CTL ou ATL indisponible."
            ),
        )

    balance = (
        current.fitness_ctl
        - current.fatigue_atl
    )

    if (
        balance
        <= thresholds.training_load.critical_balance
    ):
        level = "critical"

    elif (
        balance
        <= thresholds.training_load.warning_balance
    ):
        level = "warning"

    else:
        level = "normal"

    return ReadinessSignal(
        metric="training_load",
        level=level,
        reason=(
            f"Fraîcheur (CTL − ATL) au matin, avant ta séance : "
            f"{_signed(balance)}."
        ),
        current_value=round(
            balance,
            2,
        ),
    )


def _score_to_level(
    score: float,
    thresholds: ReadinessThresholds,
) -> ReadinessLevel:
    if score >= thresholds.score.high_min:
        return "high"

    if score >= thresholds.score.good_min:
        return "good"

    if score >= thresholds.score.moderate_min:
        return "moderate"

    if score >= thresholds.score.low_min:
        return "low"

    return "very_low"


def _build_training_constraints(
    *,
    level: ReadinessLevel,
    signals: list[ReadinessSignal],
) -> list[str]:
    constraints: list[str] = []

    if level == "moderate":
        constraints.append(
            "monitor_intensity"
        )

    elif level == "low":
        constraints.extend(
            [
                "avoid_high_intensity",
                "reduce_duration",
            ]
        )

    elif level == "very_low":
        constraints.extend(
            [
                "avoid_high_intensity",
                "reduce_duration",
                "prefer_recovery_or_rest",
            ]
        )

    critical_metrics = {
        signal.metric
        for signal in signals
        if signal.level == "critical"
    }

    if (
        "sleep_duration"
        in critical_metrics
    ):
        _append_unique(
            constraints,
            "avoid_high_intensity",
        )

    if "hrv" in critical_metrics:
        _append_unique(
            constraints,
            "monitor_recovery",
        )

    if (
        "training_load"
        in critical_metrics
    ):
        _append_unique(
            constraints,
            "reduce_training_load",
        )

    return constraints


def _append_unique(
    values: list[str],
    value: str,
) -> None:
    if value not in values:
        values.append(value)


def _evaluate_coros_recovery(
    percent: float,
    note: str | None = None,
    source: str = "COROS",
) -> ReadinessSignal:
    level = (
        "warning"
        if percent < COROS_RECOVERY_WARNING_PERCENT
        else "normal"
    )

    return ReadinessSignal(
        metric="coros_recovery",
        level=level,
        reason=(
            f"Récupération {source} {note} : {percent:.0f} %."
            if note
            else f"Récupération {source} : {percent:.0f} %."
        ),
        current_value=percent,
        note=note,
    )


def _ramp(
    value: float,
    points: list[tuple[float, float]],
) -> float:
    """Interpolation linéaire par morceaux, bornée aux extrémités."""

    if value <= points[0][0]:
        return points[0][1]

    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if value <= x1:
            return y0 + (y1 - y0) * (value - x0) / (x1 - x0)

    return points[-1][1]


def _physiology_scores(
    current: WellnessDay,
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
) -> dict[str, float]:
    """Note de 0 à 100 de chaque mesure disponible.

    Dans la norme, la note varie entre 95 et 100 ; elle descend à 75 au
    seuil d'alerte, 50 au seuil critique et 25 au-delà.
    """

    scores: dict[str, float] = {}

    hrv = comparison.hrv
    week = comparison.hrv_week
    if (
        hrv.reliable and hrv.percent_delta is not None
        and week is not None and week.reliable and week.percent_delta is not None
    ):
        # Tendance de la semaine aux trois quarts, nuit pour le reste.
        hrv = MetricComparison(
            current=hrv.current,
            baseline=hrv.baseline,
            absolute_delta=None,
            percent_delta=round(week.percent_delta * 0.75 + hrv.percent_delta * 0.25, 1),
            reliable=True,
        )
    if hrv.reliable and hrv.percent_delta is not None:
        warning = thresholds.hrv.warning_percent
        critical = thresholds.hrv.critical_percent
        scores["hrv"] = _ramp(
            hrv.percent_delta,
            [(critical * 2, 25), (critical, 50), (warning, 75), (0, 95), (10, 100)],
        )

    resting = comparison.resting_hr
    if resting.reliable and resting.percent_delta is not None:
        warning = thresholds.resting_hr.warning_percent
        critical = thresholds.resting_hr.critical_percent
        scores["resting_hr"] = _ramp(
            resting.percent_delta,
            [(-5, 100), (0, 95), (warning, 75), (critical, 50), (critical * 2, 25)],
        )

    sleep = comparison.sleep_seconds
    if sleep.current is not None:
        duration = thresholds.sleep_duration
        hours = sleep.current / 3600
        value = _ramp(
            hours,
            [
                (duration.critical_hours - 1.5, 25),
                (duration.critical_hours, 50),
                (duration.warning_hours, 75),
                (7.0, 90),
                (8.0, 100),
            ],
        )
        if sleep.reliable and sleep.percent_delta is not None:
            value = min(
                value,
                _ramp(
                    sleep.percent_delta,
                    [
                        (duration.critical_percent * 1.5, 25),
                        (duration.critical_percent, 50),
                        (duration.warning_percent, 75),
                        (0, 95),
                        (10, 100),
                    ],
                ),
            )
        scores["sleep_duration"] = value

    sleep_score = comparison.sleep_score
    if sleep_score.current is not None:
        quality = thresholds.sleep_score
        scores["sleep_score"] = _ramp(
            sleep_score.current,
            [
                (quality.critical_value - 20, 25),
                (quality.critical_value, 50),
                (quality.warning_value, 75),
                (80, 90),
                (90, 100),
            ],
        )

    if (
        current.fitness_ctl is not None
        and current.fatigue_atl is not None
    ):
        load = thresholds.training_load
        scores["training_load"] = _ramp(
            current.fitness_ctl - current.fatigue_atl,
            [
                (load.critical_balance * 2, 25),
                (load.critical_balance, 50),
                (load.warning_balance, 75),
                (0, 95),
                (5, 100),
            ],
        )

    return scores


def _base_score(
    *,
    current: WellnessDay,
    comparison: ReadinessComparison,
    thresholds: ReadinessThresholds,
    coros_recovery_percent: float | None,
) -> float:
    scores = _physiology_scores(current, comparison, thresholds)

    physiology = None
    if scores:
        total_weight = sum(_PHYSIOLOGY_WEIGHTS[name] for name in scores)
        physiology = sum(
            _PHYSIOLOGY_WEIGHTS[name] * value
            for name, value in scores.items()
        ) / total_weight

    if coros_recovery_percent is None:
        return physiology if physiology is not None else 100.0

    recovery = max(0.0, min(100.0, float(coros_recovery_percent)))
    if physiology is None:
        return recovery

    return (
        COROS_RECOVERY_WEIGHT * recovery
        + (1 - COROS_RECOVERY_WEIGHT) * physiology
    )


def _signed(value: float) -> str:
    """Nombre signé à une décimale, à la française : « +31,7 », « −1,0 »."""

    return f"{value:+.1f}".replace(".", ",").replace("-", "−")


def _duration(hours: float) -> str:
    total = round(hours * 60)
    return f"{total // 60} h {total % 60:02d}"
