"""Trajectoire du coach (`GET /api/coach/trajectory`) : semaines de charge, préparation des courses, sorties longues prévues, week-end choc.

Déplacé de coach.py sans changement de comportement."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import (
    TrainingSession,
)
from opencoach.planning.readiness.race_phase import resolve_race_phase
from opencoach.planning.readiness.race_readiness import (
    build_weekly_readiness_target,
)
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.planning.weekly.variety_rotation import (
    WEEKEND_SHOCK_DAYS_BEFORE_PEAK,
    is_long_trail,
)
from opencoach.schemas.coach import (
    CoachTrajectoryWeekResponse,
)


def _loading_tail(weeks) -> int:
    """Semaines de charge enchaînées à la fin d'une liste de semaines."""

    count = 0
    for week in reversed(weeks):
        if week.week_type.value != "loading":
            break
        count += 1
    return count


def _with_race_readiness(
    weeks: list[CoachTrajectoryWeekResponse],
    *,
    planning_input,
) -> list[CoachTrajectoryWeekResponse]:
    """Ajoute à chaque semaine la course préparée et la sortie longue visée."""

    goals = planning_input.race_readiness_goals
    if not goals:
        return weeks

    ramp_start = (
        planning_input.readiness_reference_date
        or planning_input.trajectory_start_date
    )
    enriched: list[CoachTrajectoryWeekResponse] = []
    for week in weeks:
        readiness = build_weekly_readiness_target(
            week_start=week.week_start,
            ramp_start_week=ramp_start,
            goals=goals,
            capacity_long_run_minutes=(
                planning_input.long_run_capacity_minutes
                or planning_input.long_endurance_reference_minutes
            ),
            recovery_week=week.week_type != "loading",
        )
        if readiness.focus is None:
            enriched.append(week)
            continue
        # Course de préparation : mêmes phases avancées que le programme.
        race_phase = resolve_race_phase(
            week_start=week.week_start,
            planned_phase=TrainingPhase(week.phase),
            goals=goals,
            capacity_long_run_minutes=(
                planning_input.long_run_capacity_minutes
            ),
        )
        enriched.append(
            week.model_copy(
                update={
                    "phase": (
                        race_phase.phase.value
                        if race_phase is not None
                        else week.phase
                    ),
                    "phase_week_index": (
                        race_phase.week_index
                        if race_phase is not None
                        else week.phase_week_index
                    ),
                    "focus_race_name": readiness.focus.name,
                    "focus_race_date": readiness.focus.race_date,
                    "focus_race_primary": readiness.focus.primary,
                    "race_week": readiness.race_week,
                    # La semaine qui suit une course est toujours allégée.
                    "week_type": (
                        "taper"
                        if week.week_type == "loading"
                        and race_phase is not None
                        and race_phase.phase is TrainingPhase.TAPER
                        else "recovery"
                        if week.week_type == "loading"
                        and any(
                            0 < (week.week_start - goal.race_date).days <= 7
                            for goal in goals
                        )
                        else week.week_type
                    ),
                    "long_run_target_minutes": readiness.long_run_minutes,
                    "long_run_elevation_gain_m": (
                        readiness.long_run_elevation_gain_m
                    ),
                    "long_run_rehearsal": (
                        readiness.peak_week_start == week.week_start
                    ),
                    "weekend_shock": _weekend_shock_week(week, readiness),
                }
            )
        )
    return enriched


def _with_planned_long_runs(
    weeks: list[CoachTrajectoryWeekResponse],
    *,
    db: Session,
    athlete_profile_id: UUID,
) -> list[CoachTrajectoryWeekResponse]:
    """Semaines déjà créées : la sortie longue annoncée est celle du programme.

    La trajectoire n'est qu'une estimation pour les semaines suivantes.
    """

    if not weeks:
        return weeks
    planned: dict[date, TrainingSession] = {}
    for session in db.scalars(
        select(TrainingSession).where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.type == "long_endurance",
            TrainingSession.status != "skipped",
            TrainingSession.date >= weeks[0].week_start,
            TrainingSession.date <= weeks[-1].week_end,
        )
    ):
        monday = session.date - timedelta(days=session.date.weekday())
        longest = planned.get(monday)
        if longest is None or session.duration_minutes > longest.duration_minutes:
            planned[monday] = session
    return [
        week.model_copy(
            update={
                "long_run_target_minutes": float(
                    planned[week.week_start].duration_minutes
                ),
                "long_run_elevation_gain_m": planned[
                    week.week_start
                ].elevation_gain_m,
            }
        )
        if week.week_start in planned and week.long_run_target_minutes is not None
        else week
        for week in weeks
    ]


def _weekend_shock_week(week: CoachTrajectoryWeekResponse, readiness) -> bool:
    """Mêmes règles que ``apply_weekend_shock`` : long trail, 2 et 4 semaines avant le pic."""

    focus = readiness.focus
    return bool(
        focus is not None
        and readiness.peak_week_start is not None
        and week.week_type == "loading"
        and week.phase in {"build", "specific"}
        and is_long_trail(distance_km=focus.distance_km, elevation_gain_m=focus.elevation_gain_m)
        and (readiness.peak_week_start - week.week_start).days in WEEKEND_SHOCK_DAYS_BEFORE_PEAK
    )
