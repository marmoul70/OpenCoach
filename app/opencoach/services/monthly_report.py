"""Données du bilan mensuel : sorties, programme, nuits et forme d'un mois."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from statistics import mean
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.monthly_report import (
    MonthlyReport,
    NextRace,
    Programme,
    Wellness,
    WeekVolume,
    build_monthly_report,
)
from opencoach.coaching.monthly_summary import FinishedRace
from opencoach.services.monthly_summary import _activities, _minutes, _month_bounds, _previous, _running
from opencoach.services.training_trends import RUNNING_SPORT_TYPES

# Ni repos, ni séance en plus, ni test de terrain (ajouté par l'athlète).
_NOT_PROGRAMME = {"supplementary", "rest", "physiological_test"}
_MISSED = {"skipped", "missed"}
ATHLETE_TIMEZONE = ZoneInfo("Europe/Paris")


def paris_today() -> date:
    return datetime.now(timezone.utc).astimezone(ATHLETE_TIMEZONE).date()


def _day(activity) -> date:
    from opencoach.coaching.weekly_debrief_facts import _activity_date

    return _activity_date(activity) or activity.start_at.date()


def _wellness(db: Session, athlete_profile_id: UUID, start: date, end: date) -> Wellness:
    from opencoach.database.models import WellnessDaily

    rows = db.scalars(
        select(WellnessDaily)
        .where(
            WellnessDaily.athlete_profile_id == athlete_profile_id,
            WellnessDaily.date >= start,
            WellnessDaily.date < end,
        )
        .order_by(WellnessDaily.date)
    ).all()

    def average(values):
        values = [value for value in values if value]
        return mean(values) if values else None

    # Charge de fond d'un seul fournisseur (les échelles diffèrent) : la montre
    # COROS d'abord, qui voit toutes les sorties, sinon Intervals.icu.
    providers = {row.provider for row in rows if row.fitness_ctl}
    source = "coros" if "coros" in providers else next(iter(sorted(providers)), None)
    ctl = [row.fitness_ctl for row in rows if row.fitness_ctl and row.provider == source]
    sleep = [row.sleep_seconds / 3600 for row in rows if row.sleep_seconds]
    return Wellness(
        resting_hr=average(row.resting_hr for row in rows),
        hrv=average(row.hrv for row in rows),
        sleep_hours=mean(sleep) if sleep else None,
        ctl_start=ctl[0] if ctl else None,
        ctl_end=ctl[-1] if ctl else None,
    )


def _programme(db: Session, athlete_profile_id: UUID, start: date, end: date, today: date) -> Programme:
    from opencoach.database.models import TrainingSession

    sessions = db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date >= start,
            TrainingSession.date < end,
        )
    ).all()
    programme = [item for item in sessions if item.type not in _NOT_PROGRAMME]
    return Programme(
        done=sum(1 for item in programme if item.status == "completed"),
        missed=sum(1 for item in programme if item.status in _MISSED or (item.status == "planned" and item.date < today)),
        cancelled=sum(1 for item in programme if item.status == "cancelled"),
        extra=sum(1 for item in sessions if item.type == "supplementary" and item.status == "completed"),
    )


def _weeks(activities, start: date, end: date) -> tuple[WeekVolume, ...]:
    monday = start - timedelta(days=start.weekday())
    weeks = []
    while monday < end:
        inside = [item for item in activities if monday <= _day(item) < monday + timedelta(days=7) and start <= _day(item) < end]
        weeks.append(WeekVolume(
            week_start=monday.isoformat(),
            minutes=round(sum(_minutes(item) for item in inside)),
            distance_km=round(sum((item.distance_m or 0) for item in inside if item.sport_type in RUNNING_SPORT_TYPES) / 1000, 1),
        ))
        monday += timedelta(days=7)
    # Une semaine de bord sans rien (un seul jour dans le mois, au repos) n'apporte rien.
    while weeks and weeks[-1].minutes == 0:
        weeks.pop()
    while weeks and weeks[0].minutes == 0:
        weeks.pop(0)
    return tuple(weeks)


def build_report(db: Session, athlete_profile_id: UUID, *, year: int, month: int, today: date) -> MonthlyReport:
    from opencoach.database.models.race import Race

    start, end = _month_bounds(year, month)
    before_start, _ = _month_bounds(*_previous(year, month))
    activities = _activities(db, athlete_profile_id, start, end)
    earlier = _activities(db, athlete_profile_id, before_start, start)
    races = db.scalars(
        select(Race)
        .where(Race.athlete_profile_id == athlete_profile_id, Race.status == "completed", Race.date >= start, Race.date < end)
        .order_by(Race.date)
    ).all()
    upcoming = db.scalar(
        select(Race)
        .where(Race.athlete_profile_id == athlete_profile_id, Race.status == "planned", Race.date > today)
        .order_by(Race.date)
        .limit(1)
    )
    # La prochaine course n'a de sens que pour le dernier mois écoulé ou le mois en cours.
    recent = end > today - timedelta(days=40)
    return build_monthly_report(
        year=year,
        month=month,
        running=_running(activities),
        previous=_running(earlier),
        other_minutes=sum(_minutes(item) for item in activities if item.sport_type not in RUNNING_SPORT_TYPES),
        active_days=len({_day(item) for item in activities}),
        weeks=_weeks(activities, start, end),
        programme=_programme(db, athlete_profile_id, start, end, today),
        wellness=_wellness(db, athlete_profile_id, start, end),
        previous_wellness=_wellness(db, athlete_profile_id, before_start, start),
        races=tuple(FinishedRace(name=race.name, time_minutes=race.actual_time_minutes) for race in races),
        next_race=NextRace(name=upcoming.name, days_left=(upcoming.date - today).days) if upcoming and recent else None,
    )
