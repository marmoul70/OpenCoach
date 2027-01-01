"""Lit ce que l'athlète a fait et applique le niveau ou la tolérance qu'il valide."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta
from statistics import mean, median
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.level_suggestion import (
    HISTORY_WEEKS,
    TOLERANCE_WEEKS,
    LevelSuggestion,
    LoadingWeek,
    RunWeek,
    suggest_level,
    suggest_tolerance,
)
from opencoach.coaching.session_load import classify_session_load
from opencoach.database.models import Activity, AthleteProfile, TrainingSession, WeeklyTrainingPlan
from opencoach.database.models.daily_checkin import DailyCheckIn
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.planning.athlete.level import is_discovery
from opencoach.services.return_to_training import find_current_episode
from opencoach.services.training_trends import wellness_by_date
from opencoach.training.activity_segments import is_running_sport
from opencoach.training.extra_session import is_extra_session

_HARD_SESSION_WEEKS = 10
# Nuits d'avant la période relue, pour connaître l'habitude du corps.
_BASELINE_WEEKS = 8
_MIN_NIGHTS = 4
_MIN_BASELINE_NIGHTS = 14


def programme_start(db: Session, athlete_profile_id: UUID) -> date | None:
    return db.scalar(
        select(WeeklyTrainingPlan.week_start)
        .where(WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id)
        .order_by(WeeklyTrainingPlan.week_start)
        .limit(1)
    )


def discovering(db: Session, athlete_profile_id: UUID, today: date) -> bool:
    """Programme de moins de six semaines : le niveau déclaré sert de départ."""

    return is_discovery(programme_start(db, athlete_profile_id), today)


def load_level_suggestion(
    db: Session, athlete_profile_id: UUID, *, today: date | None = None
) -> LevelSuggestion | None:
    """Une seule proposition à la fois, le niveau d'abord ; rien pendant un arrêt."""

    day = today or date.today()
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None or discovering(db, athlete_profile_id, day):
        return None
    if find_current_episode(db, athlete_profile_id=athlete_profile_id, today=day) is not None:
        return None
    monday = day - timedelta(days=day.weekday())
    return suggest_level(
        current=profile.experience,
        weeks=_run_weeks(db, athlete_profile_id, monday),
        hard_sessions=_hard_sessions(db, athlete_profile_id, day),
        today=day,
        set_on=profile.experience_set_on,
    ) or suggest_tolerance(
        current=profile.fatigue_tolerance,
        level=profile.experience,
        weeks=_loading_weeks(db, athlete_profile_id, monday),
        set_on=profile.fatigue_tolerance_set_on,
    )


def apply_level_suggestion(
    db: Session, athlete_profile_id: UUID, *, kind: str, proposed: str, today: date | None = None
) -> bool:
    """Enregistre la proposition ; faux si ce n'est plus celle du moment."""

    day = today or date.today()
    suggestion = load_level_suggestion(db, athlete_profile_id, today=day)
    if suggestion is None or (suggestion.kind, suggestion.proposed) != (kind, proposed):
        return False
    profile = db.get(AthleteProfile, athlete_profile_id)
    if kind == "level":
        profile.experience, profile.experience_set_on = proposed, day
    else:
        profile.fatigue_tolerance, profile.fatigue_tolerance_set_on = proposed, day
    db.commit()
    return True


def _run_weeks(db: Session, athlete_profile_id: UUID, monday: date) -> list[RunWeek]:
    first = monday - timedelta(weeks=HISTORY_WEEKS)
    activities = db.scalars(
        select(Activity).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.start_at >= datetime.combine(first - timedelta(days=1), datetime.min.time()),
            Activity.start_at < datetime.combine(monday + timedelta(days=1), datetime.min.time()),
        )
    ).all()
    minutes: dict[date, float] = defaultdict(float)
    days: dict[date, set[date]] = defaultdict(set)
    for activity in deduplicate_activities(activities):
        if not is_running_sport(activity.sport_type):
            continue
        run_day = (activity.start_at_local or activity.start_at).date()
        week = run_day - timedelta(days=run_day.weekday())
        minutes[week] += (activity.moving_time_seconds or activity.elapsed_time_seconds or 0) / 60
        days[week].add(run_day)
    return [
        RunWeek(week_start=week, minutes=minutes[week], run_days=len(days[week]))
        for week in (first + timedelta(weeks=index) for index in range(HISTORY_WEEKS))
    ]


def _hard_sessions(db: Session, athlete_profile_id: UUID, today: date) -> int:
    rows = db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.status == "completed",
            TrainingSession.date >= today - timedelta(weeks=_HARD_SESSION_WEEKS),
            TrainingSession.date <= today,
        )
    ).all()
    return sum(classify_session_load(row) == "quality" for row in rows)


def _loading_weeks(db: Session, athlete_profile_id: UUID, monday: date) -> list[LoadingWeek]:
    first = monday - timedelta(weeks=TOLERANCE_WEEKS)
    starts = db.scalars(
        select(WeeklyTrainingPlan.week_start)
        .where(
            WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id,
            WeeklyTrainingPlan.week_type == "loading",
            WeeklyTrainingPlan.week_start >= first,
            WeeklyTrainingPlan.week_start < monday,
        )
        .order_by(WeeklyTrainingPlan.week_start)
    ).all()
    if not starts:
        return []
    checkins = {
        row.date: row
        for row in db.scalars(
            select(DailyCheckIn).where(
                DailyCheckIn.athlete_profile_id == athlete_profile_id,
                DailyCheckIn.date >= first,
                DailyCheckIn.date < monday,
            )
        )
    }
    sessions = [
        row
        for row in db.scalars(
            select(TrainingSession).where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.date >= first,
                TrainingSession.date < monday,
                TrainingSession.type != "rest",
            )
        )
        if not is_extra_session(row)
    ]
    wellness = wellness_by_date(
        db, athlete_profile_id, first - timedelta(weeks=_BASELINE_WEEKS), monday - timedelta(days=1)
    )
    hrv = {day: float(row.hrv) for day, row in wellness["hrv"].items()}
    resting = {day: float(row.resting_hr) for day, row in wellness["resting_hr"].items()}

    weeks = []
    for start in starts:
        days = [start + timedelta(days=offset) for offset in range(7)]
        rated = [checkins[day] for day in days if day in checkins]
        planned = [row for row in sessions if start <= row.date <= days[-1]]
        week_hrv, usual_hrv = _against_usual(hrv, start, days)
        week_resting, usual_resting = _against_usual(resting, start, days)
        weeks.append(
            LoadingWeek(
                week_start=start,
                done_share=sum(row.status == "completed" for row in planned) / len(planned) if planned else 0.0,
                checkins=len(rated),
                low_days=sum(
                    row.illness or min(row.energy_rating, row.pain_wellness_rating) <= 2 for row in rated
                ),
                mean_rating=(
                    mean((row.energy_rating + row.pain_wellness_rating) / 2 for row in rated) if rated else None
                ),
                hrv_ratio=week_hrv / usual_hrv if week_hrv and usual_hrv else None,
                resting_hr_delta=(
                    week_resting - usual_resting if week_resting and usual_resting else None
                ),
            )
        )
    return weeks


def _against_usual(
    values: dict[date, float], start: date, days: list[date]
) -> tuple[float | None, float | None]:
    """Moyenne de la semaine et habitude des huit semaines d'avant."""

    week = [values[day] for day in days if day in values]
    before = [value for day, value in values.items() if start - timedelta(weeks=_BASELINE_WEEKS) <= day < start]
    return (
        mean(week) if len(week) >= _MIN_NIGHTS else None,
        median(before) if len(before) >= _MIN_BASELINE_NIGHTS else None,
    )
