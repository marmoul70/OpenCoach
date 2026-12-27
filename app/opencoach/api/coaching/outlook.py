"""Route « Le mot du coach » d'une semaine."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.api.coaching.dependencies import get_weekly_planning_context_builder
from opencoach.api.coaching.long_run_plan import planned_long_run_peaks
from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching.week_outlook import (
    OutlookActivity,
    OutlookRace,
    OutlookSession,
    build_week_outlook,
)
from opencoach.database.models import (
    Activity,
    AthleteProfile,
    Race,
    TrainingSession,
)
from opencoach.database.session import get_db
from opencoach.services.effort_history import race_minutes_estimator
from opencoach.services.endurance import load_endurance_summary


router = APIRouter(
    prefix="/api/coach",
    tags=["coach"],
)


class WeekOutlookItemResponse(BaseModel):
    category: str
    title: str
    message: str


class WeekOutlookResponse(BaseModel):
    week_start: date
    items: list[WeekOutlookItemResponse]


@router.get(
    "/weeks/{week_start}/outlook",
    response_model=WeekOutlookResponse,
)
def get_week_outlook(
    week_start: date,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
    context_builder=Depends(get_weekly_planning_context_builder),
) -> WeekOutlookResponse:
    monday = week_start - timedelta(days=week_start.weekday())
    sunday = monday + timedelta(days=6)

    sessions = _sessions(db, athlete_profile_id, monday, sunday)
    previous = _sessions(
        db,
        athlete_profile_id,
        monday - timedelta(days=7),
        monday - timedelta(days=1),
    )
    previous_long = max(
        (
            session.duration_minutes
            for session in previous
            if session.type == "long_endurance" and session.status != "skipped"
        ),
        default=None,
    )

    items = build_week_outlook(
        week_start=monday,
        sessions=sessions,
        previous_long_run_minutes=previous_long,
        previous_week_activities=_activities(
            db,
            athlete_profile_id,
            monday - timedelta(days=7),
            monday,
        ),
        next_race=_next_race(
            db,
            athlete_profile_id,
            monday,
            planned_long_run_peaks(athlete_profile_id, context_builder, db),
        ),
        missing_profile_fields=_missing_fields(db, athlete_profile_id),
        endurance=load_endurance_summary(db, athlete_profile_id, today=date.today()),
    )
    return WeekOutlookResponse(
        week_start=monday,
        items=[
            WeekOutlookItemResponse(
                category=item.category,
                title=item.title,
                message=item.message,
            )
            for item in items
        ],
    )


def _sessions(
    db: Session,
    athlete_profile_id: UUID,
    start: date,
    end: date,
) -> tuple[OutlookSession, ...]:
    rows = db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date >= start,
            TrainingSession.date <= end,
            TrainingSession.type.not_in(("supplementary", "rest")),
        )
    ).all()
    return tuple(
        OutlookSession(
            date=row.date,
            type=row.type,
            title=row.title,
            duration_minutes=row.duration_minutes,
            status=row.status,
            elevation_gain_m=row.elevation_gain_m,
        )
        for row in rows
    )


def _activities(
    db: Session,
    athlete_profile_id: UUID,
    start: date,
    end: date,
) -> tuple[OutlookActivity, ...]:
    rows = db.scalars(
        select(Activity).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.start_at >= datetime.combine(start, datetime.min.time()),
            Activity.start_at < datetime.combine(end, datetime.min.time()),
        )
    ).all()
    # Une même activité peut venir de deux fournisseurs : une par minute.
    seen: set[datetime] = set()
    activities: list[OutlookActivity] = []
    for row in rows:
        key = row.start_at.replace(second=0, microsecond=0)
        if key in seen:
            continue
        seen.add(key)
        activities.append(
            OutlookActivity(
                sport_type=row.sport_type,
                moving_minutes=(row.moving_time_seconds or 0) / 60,
            )
        )
    return tuple(activities)


def _next_race(
    db: Session,
    athlete_profile_id: UUID,
    start: date,
    planned_peaks: dict | None = None,
) -> OutlookRace | None:
    race = db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.date >= start,
            Race.status == "planned",
        )
        .order_by(Race.date)
        .limit(1)
    ).first()
    if race is None:
        return None
    return OutlookRace(
        name=race.name,
        date=race.date,
        priority=str(race.priority),
        distance_km=race.distance_km,
        elevation_gain_m=race.elevation_gain_m,
        target_time_minutes=race.target_time_minutes,
        expected_minutes=race_minutes_estimator(
            db, athlete_profile_id=athlete_profile_id, today=date.today()
        )(race),
        planned_peak=(planned_peaks or {}).get((race.name, race.date)),
    )


def _missing_fields(
    db: Session,
    athlete_profile_id: UUID,
) -> tuple[str, ...]:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return ()
    missing: list[str] = []
    if not profile.vma:
        missing.append("vma")
    if not profile.heart_rate_zones:
        missing.append("heart_rate_zones")
    if profile.threshold_heart_rate_2 is None:
        missing.append("threshold_heart_rate_2")
    if not any(
        (
            profile.carbohydrates_per_hour,
            profile.fluids_per_hour,
            profile.sodium_per_hour,
        )
    ):
        missing.append("nutrition")
    return tuple(missing)


# Séances passées restées « prévues » : ni associées à une sortie,
# ni marquées non réalisées. L'athlète règle chacune lui-même.
PENDING_SESSIONS_WINDOW_DAYS = 7


class PendingSessionResponse(BaseModel):
    id: UUID
    date: date
    type: str
    title: str
    duration_minutes: int


@router.get(
    "/pending-sessions",
    response_model=list[PendingSessionResponse],
)
def get_pending_sessions(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> list[PendingSessionResponse]:
    return list_pending_sessions(db, athlete_profile_id, date.today())


def list_pending_sessions(
    db: Session,
    athlete_profile_id: UUID,
    today: date,
) -> list[PendingSessionResponse]:
    sessions = db.scalars(
        select(TrainingSession)
        .where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.status == "planned",
            TrainingSession.activity_id.is_(None),
            TrainingSession.type.not_in(("supplementary", "rest")),
            TrainingSession.date >= today - timedelta(days=PENDING_SESSIONS_WINDOW_DAYS),
            TrainingSession.date < today,
        )
        .order_by(TrainingSession.date)
    ).all()
    return [
        PendingSessionResponse(
            id=session.id,
            date=session.date,
            type=session.type,
            title=session.title,
            duration_minutes=session.duration_minutes,
        )
        for session in sessions
    ]
