"""Tendances de l'entraînement sur plusieurs mois, semaine par semaine.

Volume de course (km, D+, durée), charge, forme et fatigue (CTL/ATL),
FC de repos et VFC, efficacité aérobie (allure ramenée à une FC de
référence sur les sorties sur route), VO2max et seuil COROS.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from statistics import mean, median
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, AthleteProfile, WellnessDaily
from opencoach.database.models.coros_daily_data import CorosDailyData
from opencoach.database.repositories.activity_dedup import deduplicate_activities as _deduplicate


RUNNING_SPORT_TYPES = frozenset(
    {"Run", "TrailRun", "Course extérieure", "Course sur tapis", "Trail", "Piste"}
)
ROAD_SPORT_TYPES = frozenset({"Run", "Course extérieure", "Piste"})

# Deux sorties de fournisseurs différents à moins de 10 min : la même.
_DUPLICATE_WINDOW = timedelta(minutes=10)
_PROVIDER_PRIORITY = {"coros": 0, "intervals": 1, "fit": 2}

# Sorties retenues pour l'efficacité : route, 5 km mini, peu de D+.
_EFFICIENCY_MIN_DISTANCE_M = 5000
_EFFICIENCY_MAX_GAIN_PER_KM = 12.0
_EFFICIENCY_MIN_HR = 100
_DEFAULT_REFERENCE_HR = 145
# Comparaison début/fin de période sur 4 semaines.
_COMPARE_WEEKS = 4


@dataclass(frozen=True, slots=True)
class TrendWeek:
    week_start: date
    running_km: float
    elevation_gain_m: float
    running_minutes: float
    total_minutes: float
    sessions: int
    training_load: float | None
    fitness_ctl: float | None
    fatigue_atl: float | None
    resting_hr: float | None
    hrv: float | None
    pace_at_reference_hr: float | None


@dataclass(frozen=True, slots=True)
class FitnessPoint:
    date: date
    vo2max: float | None
    threshold_pace_seconds_per_km: float | None


@dataclass(frozen=True, slots=True)
class TrainingTrends:
    weeks: tuple[TrendWeek, ...]
    fitness: tuple[FitnessPoint, ...]
    reference_hr: int
    summary: tuple[str, ...]


def build_training_trends(
    db: Session,
    *,
    athlete_profile_id: UUID,
    today: date,
    weeks: int,
) -> TrainingTrends:
    current_monday = today - timedelta(days=today.weekday())
    first_monday = current_monday - timedelta(weeks=weeks - 1)
    mondays = [first_monday + timedelta(weeks=index) for index in range(weeks)]

    reference_hr = _reference_hr(db, athlete_profile_id)
    activities = deduplicate_activities(
        db.scalars(
            select(Activity).where(
                Activity.athlete_profile_id == athlete_profile_id,
                Activity.start_at >= datetime.combine(first_monday, datetime.min.time()),
                Activity.start_at < datetime.combine(today + timedelta(days=1), datetime.min.time()),
            )
        ).all()
    )
    wellness = _wellness_by_date(db, athlete_profile_id, first_monday, today)

    result: list[TrendWeek] = []
    for monday in mondays:
        sunday = monday + timedelta(days=6)
        week_activities = [
            activity
            for activity in activities
            if monday <= _activity_day(activity) <= sunday
        ]
        running = [a for a in week_activities if a.sport_type in RUNNING_SPORT_TYPES]
        loads = [a.training_load for a in week_activities if a.training_load]
        week_days = [monday + timedelta(days=offset) for offset in range(7)]
        ctl_rows = [wellness["fitness_ctl"][day] for day in week_days if day in wellness["fitness_ctl"]]
        resting = [wellness["resting_hr"][day].resting_hr for day in week_days if day in wellness["resting_hr"]]
        hrv = [wellness["hrv"][day].hrv for day in week_days if day in wellness["hrv"]]
        paces = [
            pace
            for pace in (_pace_at_reference(a, reference_hr) for a in running)
            if pace is not None
        ]

        result.append(
            TrendWeek(
                week_start=monday,
                running_km=round(sum((a.distance_m or 0) for a in running) / 1000, 1),
                elevation_gain_m=round(sum((a.elevation_gain_m or 0) for a in running)),
                running_minutes=round(sum(_minutes(a) for a in running)),
                total_minutes=round(sum(_minutes(a) for a in week_activities)),
                sessions=len(week_activities),
                training_load=round(sum(loads)) if loads else None,
                fitness_ctl=round(ctl_rows[-1].fitness_ctl, 1) if ctl_rows else None,
                fatigue_atl=(
                    round(ctl_rows[-1].fatigue_atl, 1)
                    if ctl_rows and ctl_rows[-1].fatigue_atl is not None
                    else None
                ),
                resting_hr=round(mean(resting), 1) if resting else None,
                hrv=round(mean(hrv), 1) if hrv else None,
                pace_at_reference_hr=round(median(paces)) if paces else None,
            )
        )

    fitness = _fitness_points(db, athlete_profile_id, first_monday, today)
    return TrainingTrends(
        weeks=tuple(result),
        fitness=fitness,
        reference_hr=reference_hr,
        summary=_summary(result, fitness, reference_hr),
    )


def _activity_day(activity: Activity) -> date:
    moment = activity.start_at_local or activity.start_at
    return moment.date()


def _minutes(activity: Activity) -> float:
    seconds = activity.moving_time_seconds or activity.elapsed_time_seconds or 0
    return seconds / 60


def deduplicate_activities(activities) -> list[Activity]:
    """Une sortie présente chez deux fournisseurs n'est comptée qu'une fois."""

    return sorted(_deduplicate(list(activities)), key=lambda item: item.start_at)


_WELLNESS_METRICS = ("fitness_ctl", "resting_hr", "hrv")


def _wellness_by_date(
    db: Session,
    athlete_profile_id: UUID,
    start: date,
    end: date,
) -> dict[str, dict[date, WellnessDaily]]:
    """Par mesure, les lignes d'une seule source : la plus récente.

    COROS et Intervals n'ont pas la même échelle de forme (CTL) ni le
    même calcul de FC de repos : les mélanger créerait de faux sauts.
    Une source figée (synchronisation arrêtée) est donc écartée.
    """

    rows = db.scalars(
        select(WellnessDaily).where(
            WellnessDaily.athlete_profile_id == athlete_profile_id,
            WellnessDaily.date >= start,
            WellnessDaily.date <= end,
        )
    ).all()
    result: dict[str, dict[date, WellnessDaily]] = {}
    for metric in _WELLNESS_METRICS:
        latest: dict[str, date] = {}
        for row in rows:
            if getattr(row, metric) is not None:
                latest[row.provider] = max(latest.get(row.provider, row.date), row.date)
        if not latest:
            result[metric] = {}
            continue
        provider = max(
            latest,
            key=lambda name: (latest[name], -_PROVIDER_PRIORITY.get(name, 9)),
        )
        result[metric] = {
            row.date: row
            for row in rows
            if row.provider == provider and getattr(row, metric) is not None
        }
    return result


def _reference_hr(db: Session, athlete_profile_id: UUID) -> int:
    """Haut de la zone 2 de l'athlète, sinon 145 bpm."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    zones = profile.heart_rate_zones if profile is not None else None
    if isinstance(zones, dict):
        zone = zones.get("z2")
        value = zone.get("max_bpm") if isinstance(zone, dict) else None
        if isinstance(value, (int, float)) and 100 <= value <= 200:
            return int(value)
    return _DEFAULT_REFERENCE_HR


def _pace_at_reference(activity: Activity, reference_hr: int) -> float | None:
    """Allure (s/km) ramenée à la FC de référence : vitesse ∝ FC."""

    if (
        activity.sport_type not in ROAD_SPORT_TYPES
        or not activity.distance_m
        or activity.distance_m < _EFFICIENCY_MIN_DISTANCE_M
        or not activity.average_heart_rate
        or activity.average_heart_rate < _EFFICIENCY_MIN_HR
    ):
        return None
    gain_per_km = (activity.elevation_gain_m or 0) / (activity.distance_m / 1000)
    if gain_per_km > _EFFICIENCY_MAX_GAIN_PER_KM:
        return None
    speed = activity.average_speed_mps
    if not speed:
        seconds = activity.moving_time_seconds
        if not seconds:
            return None
        speed = activity.distance_m / seconds
    speed_at_reference = speed * reference_hr / activity.average_heart_rate
    if speed_at_reference <= 0:
        return None
    return 1000 / speed_at_reference


def _fitness_points(
    db: Session,
    athlete_profile_id: UUID,
    start: date,
    end: date,
) -> tuple[FitnessPoint, ...]:
    rows = db.scalars(
        select(CorosDailyData)
        .where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == "fitness_assessment",
            CorosDailyData.metric_date >= start,
            CorosDailyData.metric_date <= end,
        )
        .order_by(CorosDailyData.metric_date)
    ).all()
    points: list[FitnessPoint] = []
    for row in rows:
        payload = row.payload if isinstance(row.payload, dict) else {}
        vo2max = payload.get("vo2max")
        threshold = payload.get("threshold_pace_seconds_per_km")
        if vo2max is None and threshold is None:
            continue
        points.append(
            FitnessPoint(
                date=row.metric_date,
                vo2max=float(vo2max) if isinstance(vo2max, (int, float)) else None,
                threshold_pace_seconds_per_km=(
                    float(threshold) if isinstance(threshold, (int, float)) else None
                ),
            )
        )
    if points:
        return tuple(points)
    # Pas de bilan COROS : VO2max des autres montres, relevée par Intervals.icu.
    from opencoach.database.models import WellnessDaily

    others = db.scalars(
        select(WellnessDaily)
        .where(
            WellnessDaily.athlete_profile_id == athlete_profile_id,
            WellnessDaily.provider != "coros",
            WellnessDaily.vo2max.is_not(None),
            WellnessDaily.date >= start,
            WellnessDaily.date <= end,
        )
        .order_by(WellnessDaily.date)
    ).all()
    return tuple(
        FitnessPoint(date=row.date, vo2max=float(row.vo2max), threshold_pace_seconds_per_km=None)
        for row in others
    )


def _format_pace(seconds: float) -> str:
    total = int(round(seconds))
    return f"{total // 60}:{total % 60:02d}"


def _summary(
    weeks: list[TrendWeek],
    fitness: tuple[FitnessPoint, ...],
    reference_hr: int,
) -> tuple[str, ...]:
    items: list[str] = []
    if len(weeks) < _COMPARE_WEEKS * 2:
        return ()
    early = weeks[:_COMPARE_WEEKS]
    # La semaine en cours est incomplète : comparaison sur les 4 précédentes.
    late = weeks[-_COMPARE_WEEKS - 1:-1]

    ctl_weeks = [week for week in weeks if week.fitness_ctl is not None]
    ctl = [week.fitness_ctl for week in ctl_weeks]
    if len(ctl) >= 2:
        change = ctl[-1] - ctl[0]
        since = ctl_weeks[0].week_start
        if abs(change) >= 2:
            trend = "progresse" if change > 0 else "baisse"
            items.append(
                f"Ta forme de fond (CTL) {trend} de {abs(change):.0f} points "
                f"depuis le {since.day} {_MONTHS[since.month - 1]} "
                f"({ctl[0]:.0f} → {ctl[-1]:.0f})."
            )
        else:
            items.append(f"Ta forme de fond (CTL) est stable autour de {ctl[-1]:.0f}.")

    early_km = mean(week.running_km for week in early)
    late_km = mean(week.running_km for week in late)
    if early_km > 0 or late_km > 0:
        items.append(
            f"Course à pied : {late_km:.0f} km par semaine sur le dernier mois, "
            f"contre {early_km:.0f} km en début de période."
        )

    early_pace = [w.pace_at_reference_hr for w in weeks[: len(weeks) // 2] if w.pace_at_reference_hr]
    late_pace = [w.pace_at_reference_hr for w in weeks[len(weeks) // 2:] if w.pace_at_reference_hr]
    if len(early_pace) >= 2 and len(late_pace) >= 2:
        before, after = median(early_pace), median(late_pace)
        delta = before - after
        if abs(delta) >= 5:
            verb = "gagné" if delta > 0 else "perdu"
            items.append(
                f"Efficacité : à {reference_hr} bpm, tu as {verb} {abs(delta):.0f} s/km "
                f"({_format_pace(before)} → {_format_pace(after)} /km)."
            )
        else:
            items.append(
                f"Efficacité stable : environ {_format_pace(after)} /km à {reference_hr} bpm."
            )

    vo2 = [point for point in fitness if point.vo2max is not None]
    if len(vo2) >= 2 and vo2[-1].vo2max != vo2[0].vo2max:
        change = (vo2[-1].vo2max or 0) - (vo2[0].vo2max or 0)
        items.append(
            f"VO2max COROS : {vo2[0].vo2max:.0f} → {vo2[-1].vo2max:.0f} "
            f"({'+' if change > 0 else ''}{change:.0f})."
        )
    return tuple(items)


_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre",
)
