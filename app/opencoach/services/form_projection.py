"""Forme prévue jusqu'à une course : rassemble les données du calcul.

Point de départ : les dernières CTL/ATL relevées (COROS d'abord, même
échelle que la montre). Charges à venir : séances prévues estimées à
l'échelle de la montre, puis temps visé par la trajectoire semaine par
semaine, et les courses elles-mêmes. Rien n'est enregistré.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.constraint_impact import blocked_training_dates
from opencoach.database.models import AthleteProfile, Race, WellnessDaily
from opencoach.database.repositories import (
    SqlActivityRepository,
    SqlAthleteConstraintRepository,
    SqlTrainingSessionRepository,
)
from opencoach.training.daily_load_service import DailyTrainingLoadService
from opencoach.training.form_projection import (
    FormPoint,
    RaceDayVerdict,
    project,
    race_day_verdict,
    spread_week,
)
from opencoach.training.load_estimation import estimate_prescribed_load
from opencoach.training.load_scale import athlete_load_scale

HISTORY_DAYS = 42
MAX_DAYS_AHEAD = 7 * 30
# Une course se court plus fort qu'une sortie moyenne.
RACE_INTENSITY = 1.3
# Part du temps de la trajectoire gardée la semaine d'une course de préparation.
RACE_WEEK_SHARE = 0.5
ACTIVATION_MINUTES = 40
_FALLBACK_LOAD_PER_MINUTE = 1.2


@dataclass(frozen=True, slots=True)
class FormProjectionResult:
    race_id: UUID
    race_name: str
    race_date: date
    primary: bool
    start_day: date
    points: tuple[FormPoint, ...]
    ctl_now: float
    atl_now: float
    ctl_race: float
    atl_race: float
    tsb_race: float
    verdict: RaceDayVerdict
    other_races: tuple[tuple[date, str], ...]
    absences: tuple[tuple[date, date], ...]


def next_race(db: Session, athlete_profile_id: UUID, today: date) -> Race | None:
    return db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.date >= today,
            Race.status == "planned",
        )
        .order_by(Race.date)
    ).first()


def _form_rows(db: Session, athlete_profile_id: UUID, since: date, today: date):
    rows = db.scalars(
        select(WellnessDaily).where(
            WellnessDaily.athlete_profile_id == athlete_profile_id,
            WellnessDaily.date >= since,
            WellnessDaily.date <= today,
            WellnessDaily.fitness_ctl.is_not(None),
            WellnessDaily.fatigue_atl.is_not(None),
        )
    ).all()
    # Une seule source : les échelles COROS et Intervals diffèrent.
    providers = {row.provider for row in rows}
    provider = "coros" if "coros" in providers else (sorted(providers)[0] if providers else None)
    return sorted((row for row in rows if row.provider == provider), key=lambda row: row.date)


def _load_per_minute(activities) -> float:
    loads = minutes = 0.0
    for activity in activities:
        load = getattr(activity, "training_load", None)
        seconds = getattr(activity, "moving_time_seconds", None)
        if load and seconds:
            loads += float(load)
            minutes += seconds / 60
    return loads / minutes if minutes >= 120 else _FALLBACK_LOAD_PER_MINUTE


def _day(activity) -> date:
    local = getattr(activity, "start_at_local", None)
    return (local or activity.start_at).date()


def build_form_projection(
    db: Session,
    *,
    athlete_profile_id: UUID,
    race: Race,
    today: date,
    trajectory_minutes: dict[date, float],
    race_minutes: Callable[[Race], float | None],
) -> FormProjectionResult | None:
    """Projection de la forme jusqu'au matin de ``race``."""

    if race.date <= today or race.date > today + timedelta(days=MAX_DAYS_AHEAD):
        return None
    rows = _form_rows(db, athlete_profile_id, today - timedelta(days=HISTORY_DAYS), today)
    recent = [row for row in rows if row.date >= today - timedelta(days=3)]
    if not recent:
        return None
    # Le relevé du jour arrive le matin, souvent avant la séance : on part de
    # celui de la veille et la journée en cours est comptée comme les autres
    # (sortie faite, sinon séance prévue).
    before_today = [row for row in recent if row.date < today]
    start = before_today[-1] if before_today else recent[-1]
    # Valeurs affichées « aujourd'hui » : le dernier relevé, comme la montre et
    # la page du coach ; le calcul, lui, repart de la veille.
    latest = recent[-1]
    ctl_now, atl_now = float(latest.fitness_ctl), float(latest.fatigue_atl)

    activity_repository = SqlActivityRepository(db)
    session_repository = SqlTrainingSessionRepository(db)
    profile = db.get(AthleteProfile, athlete_profile_id)
    weekdays = tuple(int(day) for day in (profile.available_days or [])) if profile else ()

    activities = activity_repository.list_activities_between(
        athlete_profile_id, today - timedelta(days=HISTORY_DAYS), today
    )
    per_minute = _load_per_minute(activities)
    scale = athlete_load_scale(
        activity_repository, athlete_profile_id, today, session_repository
    )

    loads: dict[date, float] = {}
    # Déjà fait depuis le dernier relevé (relevé de la veille, sortie du jour).
    if start.date < today:
        daily = DailyTrainingLoadService(
            activity_repository=activity_repository,
            training_session_repository=session_repository,
        ).calculate_range(athlete_profile_id, start.date + timedelta(days=1), today)
        for item in daily:
            if item.total_load:
                loads[item.date] = float(item.total_load)

    end = race.date - timedelta(days=1)
    planned_weeks: set[date] = set()
    for session in session_repository.list_sessions_between(athlete_profile_id, today, end):
        planned_weeks.add(session.date - timedelta(days=session.date.weekday()))
        if session.status != "planned" or session.type == "rest":
            continue
        if session.date == today and today in loads:
            continue
        loads[session.date] = loads.get(session.date, 0.0) + estimate_prescribed_load(session, scale)

    races = db.scalars(
        select(Race).where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.date > today,
            Race.date < race.date,
            Race.status == "planned",
        )
    ).all()
    race_days = {other.date for other in races}
    # Autour d'une course, le programme protège les jours : rien les deux
    # veilles et les deux lendemains, sauf l'activation de la veille.
    race_dates = race_days | {race.date}
    quiet_days = {
        day + timedelta(days=offset)
        for day in race_dates
        for offset in (-2, -1, 1, 2)
    }

    constraints = tuple(
        SqlAthleteConstraintRepository(db).list_overlapping(athlete_profile_id, today, end)
    )
    blocked: set[date] = set()
    absences: list[tuple[date, date]] = []
    limited: dict[date, float] = {}
    for item in constraints:
        if item.availability == "unavailable" or item.running_allowed is False:
            absences.append((max(item.start_date, today), min(item.end_date, end)))
        elif item.availability == "limited" and item.max_duration_minutes:
            day = max(item.start_date, today + timedelta(days=1))
            while day <= min(item.end_date, end):
                limited[day] = min(limited.get(day, 1e9), float(item.max_duration_minutes))
                day += timedelta(days=1)

    week = today - timedelta(days=today.weekday())
    fallback = next(iter(trajectory_minutes.values()), None)
    if fallback is None:
        # Sans trajectoire : le temps habituel des quatre dernières semaines.
        recent_seconds = sum(
            getattr(activity, "moving_time_seconds", 0) or 0
            for activity in activities
            if _day(activity) > today - timedelta(days=28)
        )
        fallback = recent_seconds / 60 / 4 or None
    while week <= end:
        blocked |= blocked_training_dates(constraints, week)
        if week not in planned_weeks:
            minutes = trajectory_minutes.get(week)
            if minutes is None:
                later = [value for key, value in sorted(trajectory_minutes.items()) if key <= week]
                minutes = later[-1] if later else fallback
            week_end = week + timedelta(days=6)
            race_in_week = [day for day in race_dates if week <= day <= week_end]
            if minutes and race_in_week and race.date not in race_in_week:
                # Semaine d'une course de préparation : le temps de la
                # trajectoire compte la semaine entière, la course en prend
                # une bonne part et les jours d'avant sont allégés.
                minutes *= RACE_WEEK_SHARE
            if minutes:
                spread = spread_week(
                    week_start=week,
                    minutes=minutes,
                    load_per_minute=per_minute,
                    training_weekdays=weekdays,
                    skip=blocked | race_days | quiet_days,
                )
                for day, load in spread.items():
                    if today < day <= end:
                        loads[day] = load
        week += timedelta(days=7)

    for other in races:
        expected = race_minutes(other) or (other.target_time_minutes or 0)
        if expected:
            loads[other.date] = float(expected) * per_minute * RACE_INTENSITY
    for day in race_dates:
        eve = day - timedelta(days=1)
        if today < eve <= end and eve not in blocked and eve not in loads:
            loads[eve] = ACTIVATION_MINUTES * per_minute * 0.8

    # « Un peu de temps » : jamais plus que le temps donné ces jours-là.
    for day, minutes_left in limited.items():
        if day in loads:
            loads[day] = min(loads[day], minutes_left * per_minute)

    projected = project(
        start=start.date, ctl=float(start.fitness_ctl), atl=float(start.fatigue_atl), loads=loads, until=end
    )
    morning = projected[-1] if projected else FormPoint(latest.date, ctl_now, atl_now, False)
    history = tuple(
        FormPoint(day=row.date, ctl=float(row.fitness_ctl), atl=float(row.fatigue_atl), projected=False)
        for row in rows
        if row.date <= start.date
    )
    primary = race.priority == "primary"
    return FormProjectionResult(
        race_id=race.id,
        race_name=race.name,
        race_date=race.date,
        primary=primary,
        start_day=start.date,
        points=history + tuple(projected),
        ctl_now=ctl_now,
        atl_now=atl_now,
        ctl_race=morning.ctl,
        atl_race=morning.atl,
        tsb_race=morning.tsb,
        verdict=race_day_verdict(
            tsb=morning.tsb,
            ctl_now=ctl_now,
            ctl_race=morning.ctl,
            primary=primary,
            long_race=(race_minutes(race) or race.target_time_minutes or 0) >= 180,
        ),
        other_races=tuple(sorted((other.date, other.name) for other in races)),
        absences=tuple(absences),
    )
