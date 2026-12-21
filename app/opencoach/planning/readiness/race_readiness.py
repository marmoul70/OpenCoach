"""Préparation des courses : sortie longue et volume hebdomadaire.

La course objectif (priorité ``primary``) est celle où l'athlète vise sa
meilleure performance. Une course de préparation (``training``) n'est pas
un pic de forme, mais l'athlète doit pouvoir la terminer dans un temps
raisonnable : la sortie longue doit donc aussi progresser vers elle.

Pour chaque course à venir, le module calcule :

- la durée estimée de la course ;
- la sortie longue « pic » à atteindre quelques semaines avant ;
- une progression hebdomadaire prudente depuis la capacité actuelle ;
- un plancher de volume hebdomadaire cohérent avec cette sortie longue.

Le volume déclaré par l'athlète reste un repère : une grosse semaine peut
le dépasser, le dépassement est alors signalé (voir ``volume_check``).

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta


# Allure moyenne par kilomètre-effort (km + D+/100) quand aucun temps
# cible n'est saisi : 8 min en trail, 6 min sur route.
_TRAIL_MINUTES_PER_KM_EFFORT = 8.0
_ROAD_MINUTES_PER_KM_EFFORT = 6.0

# Part de la durée de course visée par la sortie longue la plus longue.
_PRIMARY_LONG_RUN_RATIO = 0.65
_TRAINING_LONG_RUN_RATIO = 0.55
_PRIMARY_LONG_RUN_CAP = 270.0
_TRAINING_LONG_RUN_CAP = 210.0

# Progression maximale de la sortie longue d'une semaine à l'autre.
# 10 % de la plus longue sortie récente, entre 10 et 20 minutes.
_WEEKLY_STEP_SHARE = 0.10
_MIN_STEP_LIMIT_MINUTES = 10.0
_MAX_WEEKLY_STEP_MINUTES = 20.0
_MIN_WEEKLY_STEP_MINUTES = 5.0
# Une semaine sur quatre environ est une semaine de récupération.
_LOADING_WEEK_SHARE = 0.75

_RECOVERY_WEEK_FACTOR = 0.70
# Semaine qui suit une course : sortie longue limitée à cette part du pic
# de la course suivante.
_POST_RACE_LONG_RUN_FACTOR = 0.60
_POST_RACE_WINDOW_DAYS = 7
# Deuxième semaine après une course : reprise progressive.
_SECOND_POST_RACE_LONG_RUN_FACTOR = 0.80
_SECOND_POST_RACE_WINDOW_DAYS = 14
# Dernier week-end avant une course : on entretient, on ne construit plus.
_LAST_WEEK_LONG_RUN_MINUTES = 90.0
# Course à moins de six jours du dimanche : plus court encore.
_LAST_DAYS_LONG_RUN_MINUTES = 60.0
_LAST_DAYS = 5
# Volume de la semaine autour d'une course, rapporté au volume habituel :
# dernière semaine avant, puis les deux semaines qui suivent.
_LAST_WEEK_VOLUME_FACTOR = 0.75
_POST_RACE_VOLUME_FACTOR = 0.65
_SECOND_POST_RACE_VOLUME_FACTOR = 0.85
# La sortie longue représente au plus la moitié du volume d'une semaine
# de charge : le plancher hebdomadaire en découle.
_LONG_RUN_WEEKLY_SHARE = 0.50
_LIGHT_WEEK_LONG_RUN_SHARE = 0.60

# Part du dénivelé de course reproduite, au prorata de la durée.
_PRIMARY_ELEVATION_SHARE = 0.80
_TRAINING_ELEVATION_SHARE = 0.70


@dataclass(frozen=True, slots=True)
class RaceReadinessGoal:
    """Course à préparer, quelle que soit sa priorité."""

    race_id: str
    name: str
    race_date: date
    distance_km: float
    elevation_gain_m: float | None = None
    target_time_minutes: float | None = None
    primary: bool = False
    # Durée attendue d'après l'historique de l'athlète, sans temps cible.
    expected_minutes: float | None = None
    # Course de préparation : « training », « preparation », « rehearsal ».
    role: str | None = None

    def __post_init__(self) -> None:
        if self.distance_km <= 0:
            raise ValueError(
                "La distance d'une course doit être strictement positive."
            )


@dataclass(frozen=True, slots=True)
class WeeklyReadinessTarget:
    """Objectifs de préparation d'une semaine donnée."""

    week_start: date
    focus: RaceReadinessGoal | None = None
    long_run_minutes: float | None = None
    long_run_elevation_gain_m: float | None = None
    weekly_minutes_floor: float | None = None
    peak_long_run_minutes: float | None = None
    peak_week_start: date | None = None
    race_week: bool = False
    # Semaine d'une course d'entraînement : pas d'autre sortie longue.
    training_run: bool = False
    # Part du volume habituel à garder cette semaine (course proche).
    volume_factor: float = 1.0
    notes: tuple[str, ...] = ()


def week_start_of(value: date) -> date:
    """Lundi de la semaine contenant la date."""

    return value - timedelta(days=value.weekday())


def estimate_race_duration_minutes(goal: RaceReadinessGoal) -> float:
    """Durée : temps cible, sinon historique de l'athlète, sinon barème."""

    if goal.target_time_minutes is not None and goal.target_time_minutes > 0:
        return float(goal.target_time_minutes)
    if goal.expected_minutes is not None and goal.expected_minutes > 0:
        return float(goal.expected_minutes)

    elevation = goal.elevation_gain_m or 0.0
    km_effort = goal.distance_km + elevation / 100.0
    trail = elevation / goal.distance_km >= 10.0
    pace = (
        _TRAIL_MINUTES_PER_KM_EFFORT
        if trail
        else _ROAD_MINUTES_PER_KM_EFFORT
    )
    return km_effort * pace


def peak_long_run_minutes(goal: RaceReadinessGoal) -> float:
    """Sortie longue la plus longue à atteindre avant la course."""

    duration = estimate_race_duration_minutes(goal)

    if duration <= 120.0:
        # Courses courtes : une sortie longue un peu plus longue que la
        # course, entre 1 h et 1 h 45.
        return _round_to_five(min(max(duration * 1.2, 60.0), 105.0))

    ratio = (
        _PRIMARY_LONG_RUN_RATIO
        if goal.primary
        else _TRAINING_LONG_RUN_RATIO
    )
    cap = (
        _PRIMARY_LONG_RUN_CAP
        if goal.primary
        else _TRAINING_LONG_RUN_CAP
    )
    return _round_to_five(min(max(duration * ratio, 120.0), cap))


def peak_week_start(goal: RaceReadinessGoal) -> date:
    """Semaine où la sortie longue « pic » doit être réalisée."""

    duration = estimate_race_duration_minutes(goal)
    if duration >= 180.0:
        lead_days = 21
    elif duration >= 120.0:
        lead_days = 14
    else:
        lead_days = 10
    return week_start_of(goal.race_date - timedelta(days=lead_days))


TRAINING_ROLE = "training"


def is_training_run(goal: RaceReadinessGoal) -> bool:
    """Course d'entraînement : courue comme une grosse sortie longue, sans
    affûtage ni semaine de récupération (deux jours faciles avant et après)."""

    return not goal.primary and goal.role == TRAINING_ROLE


def long_run_elevation_gain_m(
    goal: RaceReadinessGoal,
    long_run_minutes: float,
) -> float | None:
    """Dénivelé conseillé pour une sortie longue de cette durée."""

    if not goal.elevation_gain_m:
        return None
    duration = estimate_race_duration_minutes(goal)
    share = (
        _PRIMARY_ELEVATION_SHARE
        if goal.primary
        else _TRAINING_ELEVATION_SHARE
    )
    value = goal.elevation_gain_m * (long_run_minutes / duration) * share
    return float(int(round(value / 50.0)) * 50)


def build_weekly_readiness_target(
    *,
    week_start: date,
    ramp_start_week: date,
    goals: tuple[RaceReadinessGoal, ...],
    capacity_long_run_minutes: float | None,
    recovery_week: bool = False,
) -> WeeklyReadinessTarget:
    """Calcule les objectifs de préparation d'une semaine.

    ``ramp_start_week`` est la semaine à partir de laquelle la capacité
    actuelle est mesurée : la progression se compte depuis elle, ce qui
    permet aussi de prévoir les semaines suivantes.
    """

    week_start = week_start_of(week_start)
    ramp_start_week = week_start_of(ramp_start_week)
    week_end = week_start + timedelta(days=6)
    # Course d'entraînement dans la semaine : elle remplace la sortie longue,
    # la semaine reste une semaine de travail.
    training_run = next(
        (
            goal for goal in goals
            if is_training_run(goal) and week_start <= goal.race_date <= week_end
        ),
        None,
    )
    goals = tuple(goal for goal in goals if not is_training_run(goal))
    if training_run is not None and not any(
        week_start <= goal.race_date <= week_end for goal in goals
    ):
        return WeeklyReadinessTarget(
            week_start=week_start,
            focus=training_run,
            training_run=True,
            notes=(
                f"{training_run.name} ({_format_date(training_run.race_date)}) "
                "en course d'entraînement : elle remplace la sortie longue, "
                "la semaine reste une semaine de travail.",
            ),
        )
    upcoming = tuple(
        sorted(
            (goal for goal in goals if goal.race_date >= week_start),
            key=lambda goal: goal.race_date,
        )
    )
    capacity = max(capacity_long_run_minutes or 0.0, 45.0)

    if not upcoming:
        return _after_last_race(
            week_start=week_start,
            goals=goals,
            capacity=capacity,
        )

    # Semaine de course : la course remplace la sortie longue.
    in_week = tuple(
        goal for goal in upcoming if goal.race_date <= week_end
    )
    if in_week:
        goal = in_week[0]
        return WeeklyReadinessTarget(
            week_start=week_start,
            focus=goal,
            peak_long_run_minutes=peak_long_run_minutes(goal),
            peak_week_start=peak_week_start(goal),
            race_week=True,
            notes=(
                f"Semaine de course : {goal.name} "
                f"({_format_date(goal.race_date)}). "
                "Pas de sortie longue, séances courtes et faciles.",
            ),
        )

    candidates: list[tuple[float, RaceReadinessGoal, bool]] = []
    for goal in upcoming:
        peak = peak_long_run_minutes(goal)
        peak_week = peak_week_start(goal)
        if week_start > peak_week:
            # Entre le pic et la course : affûtage progressif.
            weeks_to_race = (week_start_of(goal.race_date) - week_start).days // 7
            if weeks_to_race <= 1:
                limit = (
                    _LAST_DAYS_LONG_RUN_MINUTES
                    if (goal.race_date - week_end).days <= _LAST_DAYS
                    else _LAST_WEEK_LONG_RUN_MINUTES
                )
                taper_minutes = min(peak * 0.60, limit)
            else:
                taper_minutes = peak * 0.75
            # Jamais plus que la progression normale, même en retard.
            taper_minutes = min(
                taper_minutes, capacity + _step_limit(capacity)
            )
            candidates.append((_round_to_five(taper_minutes), goal, True))
            continue
        weeks_available = max(
            (peak_week - ramp_start_week).days // 7,
            0,
        )
        weeks_elapsed = max((week_start - ramp_start_week).days // 7, 0)
        loading_weeks = max(weeks_available * _LOADING_WEEK_SHARE, 1.0)
        needed_step = max(peak - capacity, 0.0) / loading_weeks
        step = min(
            max(needed_step, _MIN_WEEKLY_STEP_MINUTES),
            _step_limit(capacity),
        )
        if peak <= capacity:
            target = peak
        else:
            target = min(
                peak,
                capacity + step * (weeks_elapsed * _LOADING_WEEK_SHARE + 1),
            )
        candidates.append((_round_to_five(target), goal, False))

    # Un affûtage proche l'emporte : on ne charge pas avant une course.
    tapering = [item for item in candidates if item[2]]
    if tapering:
        long_target, focus, _ = min(
            tapering,
            key=lambda item: item[1].race_date,
        )
    else:
        long_target, focus, _ = max(candidates, key=lambda item: item[0])

    peak = peak_long_run_minutes(focus)
    peak_week = peak_week_start(focus)
    notes: list[str] = []
    volume_factor = 1.0
    if tapering and (week_start_of(focus.race_date) - week_start).days <= 7:
        volume_factor = _LAST_WEEK_VOLUME_FACTOR

    if recovery_week and not tapering:
        long_target = _round_to_five(long_target * _RECOVERY_WEEK_FACTOR)

    # Semaine qui suit une course : on récupère avant de recharger.
    recent_races = tuple(
        goal
        for goal in goals
        if week_start - timedelta(days=_POST_RACE_WINDOW_DAYS)
        <= goal.race_date
        < week_start
    )
    post_race = bool(recent_races)
    if post_race:
        volume_factor = _POST_RACE_VOLUME_FACTOR
        long_target = min(
            long_target,
            _round_to_five(peak * _POST_RACE_LONG_RUN_FACTOR),
        )
        notes.append(
            f"Semaine qui suit {recent_races[-1].name} : récupération, "
            f"sortie longue limitée à {_format_minutes(long_target)}."
        )
    elif any(
        week_start - timedelta(days=_SECOND_POST_RACE_WINDOW_DAYS)
        <= goal.race_date
        < week_start
        for goal in goals
    ):
        volume_factor = min(volume_factor, _SECOND_POST_RACE_VOLUME_FACTOR)
        long_target = min(
            long_target,
            _round_to_five(peak * _SECOND_POST_RACE_LONG_RUN_FACTOR),
        )

    objective = _reachable_peak(
        peak=peak,
        capacity=capacity,
        ramp_start_week=ramp_start_week,
        peak_week=peak_week,
    )
    if recovery_week or tapering:
        objective = max(objective, min(long_target, peak))
    reachable = objective >= peak
    notes.append(
        f"Préparation de {focus.name} ({_format_date(focus.race_date)}) : "
        f"sortie longue visée {_format_minutes(long_target)} cette semaine, "
        + (
            "course proche, on garde des forces."
            if tapering
            else f"objectif {_format_minutes(objective)} la semaine du "
            f"{_format_date(peak_week)}."
        )
    )
    if not reachable and not tapering:
        notes.append(
            f"Le délai est court pour atteindre {_format_minutes(peak)} "
            "en sécurité : la progression est plafonnée, vise une gestion "
            "prudente le jour de la course."
        )

    if recovery_week or tapering or post_race:
        # Semaine allégée : la sortie longue pèse davantage dans le total.
        weekly_floor = _round_to_five(long_target / _LIGHT_WEEK_LONG_RUN_SHARE)
    else:
        weekly_floor = _round_to_five(long_target / _LONG_RUN_WEEKLY_SHARE)

    return WeeklyReadinessTarget(
        week_start=week_start,
        focus=focus,
        long_run_minutes=long_target,
        long_run_elevation_gain_m=long_run_elevation_gain_m(focus, long_target),
        weekly_minutes_floor=weekly_floor,
        peak_long_run_minutes=peak,
        peak_week_start=peak_week,
        volume_factor=volume_factor,
        notes=tuple(notes),
    )


def _after_last_race(
    *,
    week_start: date,
    goals: tuple[RaceReadinessGoal, ...],
    capacity: float,
) -> WeeklyReadinessTarget:
    """Deux semaines de reprise après une course, même sans autre objectif."""

    recent = tuple(
        goal
        for goal in goals
        if week_start - timedelta(days=_SECOND_POST_RACE_WINDOW_DAYS)
        <= goal.race_date
        < week_start
    )
    if not recent:
        return WeeklyReadinessTarget(week_start=week_start)
    goal = max(recent, key=lambda item: item.race_date)
    first_week = (week_start - goal.race_date).days <= _POST_RACE_WINDOW_DAYS
    factor = (
        _POST_RACE_LONG_RUN_FACTOR
        if first_week
        else _SECOND_POST_RACE_LONG_RUN_FACTOR
    )
    long_target = _round_to_five(capacity * factor)
    return WeeklyReadinessTarget(
        week_start=week_start,
        focus=goal,
        long_run_minutes=long_target,
        weekly_minutes_floor=_round_to_five(
            long_target / _LIGHT_WEEK_LONG_RUN_SHARE
        ),
        volume_factor=(
            _POST_RACE_VOLUME_FACTOR
            if first_week
            else _SECOND_POST_RACE_VOLUME_FACTOR
        ),
        notes=(
            f"Reprise après {goal.name} : sortie longue limitée à "
            f"{_format_minutes(long_target)}.",
        ),
    )


def _step_limit(capacity: float) -> float:
    """Allongement maximal de la sortie longue d'une semaine à l'autre."""

    return min(
        max(capacity * _WEEKLY_STEP_SHARE, _MIN_STEP_LIMIT_MINUTES),
        _MAX_WEEKLY_STEP_MINUTES,
    )


def _reachable_peak(
    *,
    peak: float,
    capacity: float,
    ramp_start_week: date,
    peak_week: date,
) -> float:
    """Sortie longue atteignable la semaine du pic, sans brûler d'étape."""

    weeks_available = max((peak_week - ramp_start_week).days // 7, 0)
    loading_weeks = weeks_available * _LOADING_WEEK_SHARE + 1
    return min(
        peak,
        _round_to_five(capacity + _step_limit(capacity) * loading_weeks),
    )


def _round_to_five(value: float) -> float:
    return float(max(5, int(round(value / 5.0)) * 5))


_MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)


def _format_date(value: date) -> str:
    return f"{value.day} {_MONTHS[value.month - 1]}"


def _format_minutes(value: float) -> str:
    minutes = int(round(value))
    hours, rest = divmod(minutes, 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"
