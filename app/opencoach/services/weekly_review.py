"""Rassemble les données du bilan de la semaine (dernière semaine close)."""

from __future__ import annotations

import logging
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.weekly_review import (
    NextRace,
    WeekInputs,
    WeekPlan,
    WeeklyReview,
    WeekSession,
    build_weekly_review,
)
from opencoach.database.models import (
    Activity,
    DailyCheckIn,
    Race,
    SessionExecutionAnalysis,
    TrainingSession,
    WeeklyDebriefRecord,
    WeeklyTrainingPlan,
)
from opencoach.services.recovery_heart_rate import load_recovery_summary
from opencoach.services.week_shape import load_week_shape_note

logger = logging.getLogger(__name__)


def load_weekly_review(
    db: Session,
    athlete_profile_id: UUID,
    *,
    today: date,
) -> WeeklyReview | None:
    """Bilan de la dernière semaine close ; None s'il n'y en a pas encore."""

    record = db.scalar(
        select(WeeklyDebriefRecord)
        .where(
            WeeklyDebriefRecord.athlete_profile_id == athlete_profile_id,
            WeeklyDebriefRecord.week_start <= today,
        )
        .order_by(WeeklyDebriefRecord.week_start.desc())
        .limit(1)
    )
    if record is None:
        return None
    week_start = record.week_start
    week_end = week_start + timedelta(days=6)
    facts = record.facts_payload if isinstance(record.facts_payload, dict) else {}

    checkins = db.scalars(
        select(DailyCheckIn).where(
            DailyCheckIn.athlete_profile_id == athlete_profile_id,
            DailyCheckIn.date.between(week_start, week_end),
        )
    ).all()
    race = db.scalar(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.date >= today,
            Race.status == "planned",
        )
        .order_by(Race.date)
        .limit(1)
    )
    recovery = load_recovery_summary(db, athlete_profile_id, today=week_end)
    return build_weekly_review(
        WeekInputs(
            week_start=week_start,
            today=today,
            planned=int(facts.get("planned_sessions") or 0),
            completed=int(facts.get("completed_sessions") or 0),
            skipped=int(facts.get("skipped_sessions") or 0),
            supplementary=int(facts.get("supplementary_sessions") or 0),
            key_planned=int(facts.get("key_sessions_planned") or 0),
            key_completed=int(facts.get("key_sessions_completed") or 0),
            sessions=_week_sessions(db, athlete_profile_id, week_start, week_end),
            plan=_plan(db, athlete_profile_id, week_start),
            next_plan=_plan(db, athlete_profile_id, week_start + timedelta(days=7)),
            next_sessions=_week_sessions(
                db, athlete_profile_id, week_start + timedelta(days=7), week_end + timedelta(days=7)
            ),
            race=(
                NextRace(race.name, race.date, race.distance_km, race.elevation_gain_m)
                if race is not None
                else None
            ),
            energy_ratings=tuple(item.energy_rating for item in checkins),
            wellness_ratings=tuple(item.pain_wellness_rating for item in checkins),
            illness=any(item.illness for item in checkins),
            recovery_trend=recovery.trend if recovery is not None else None,
            next_shape_note=_safe_shape_note(db, athlete_profile_id, week_start + timedelta(days=7)),
        )
    )


def _safe_shape_note(db: Session, athlete_profile_id: UUID, week_start: date) -> str | None:
    try:
        return load_week_shape_note(db, athlete_profile_id, week_start)
    except Exception:
        logger.exception("Note sur la forme de la semaine indisponible.")
        return None


def _plan(db: Session, athlete_profile_id: UUID, week_start: date) -> WeekPlan | None:
    plan = db.scalar(
        select(WeeklyTrainingPlan).where(
            WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id,
            WeeklyTrainingPlan.week_start == week_start,
        )
    )
    if plan is None:
        return None
    return WeekPlan(plan.phase, plan.phase_week_index, plan.week_type, plan.target_duration_minutes)


def _week_sessions(
    db: Session, athlete_profile_id: UUID, start: date, end: date
) -> tuple[WeekSession, ...]:
    rows = db.execute(
        select(TrainingSession, SessionExecutionAnalysis, Activity.moving_time_seconds, Activity.elapsed_time_seconds)
        .outerjoin(
            SessionExecutionAnalysis,
            SessionExecutionAnalysis.training_session_id == TrainingSession.id,
        )
        .outerjoin(Activity, Activity.id == TrainingSession.activity_id)
        .where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.date.between(start, end),
        )
        .order_by(TrainingSession.date)
    ).all()
    return tuple(
        WeekSession(
            day=session.date,
            type=session.type,
            title=session.title,
            duration_minutes=session.duration_minutes,
            status=session.status,
            tags=session_tags(session.type, analysis),
            done_minutes=((moving or elapsed) / 60) if (moving or elapsed) else None,
        )
        for session, analysis, moving, elapsed in rows
        if session.status != "cancelled"
    )


def session_tags(session_type: str, analysis: SessionExecutionAnalysis | None) -> tuple[str, ...]:
    """Étiquettes du mot du coach ; déduites du texte gardé pour un ancien débrief."""

    if analysis is None:
        return ()
    insights = analysis.insights if isinstance(analysis.insights, dict) else {}
    coach = insights.get("coach")
    if isinstance(coach, dict) and isinstance(coach.get("tags"), list):
        return tuple(str(tag) for tag in coach["tags"])

    # Ancien débrief (avant 1.47.0) : lu, jamais recalculé.
    tags: list[str] = []
    attention = " ".join(analysis.attention_points or [])
    comparison = insights.get("comparison") or ""
    if "c'est un progrès" in comparison:
        tags.append("endurance_progress")
    if session_type == "long_endurance" and "Ralentissement" in attention:
        tags.append("long_fade")
    if session_type == "long_endurance" and "Dérive cardiaque faible" in " ".join(analysis.strengths or []):
        tags.append("long_solid")
    if analysis.goal_type == "endurance" and analysis.overall_status == "non_compliant":
        tags.append("easy_too_fast")
    if analysis.goal_type == "intervals" and analysis.overall_status == "compliant":
        tags.append("intervals_done")
        rows = (insights.get("repetitions") or {}).get("rows") or []
        if len(rows) >= 2 and all(row.get("status") in ("in", "fast") for row in rows):
            if rows[-1].get("pace", 0) <= min(row.get("pace", 0) for row in rows):
                tags.append("reps_reserve")
    if analysis.goal_type == "intervals" and analysis.overall_status != "compliant":
        tags.append("reps_off")
    return tuple(tags)
