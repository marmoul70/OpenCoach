"""Données de la proposition de test : semaines planifiées, derniers tests, courses."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.constraint_impact import blocked_training_dates
from opencoach.coaching.field_tests import HALF_COOPER, TEST_TYPE, THRESHOLD_30
from opencoach.coaching.session_load import classify_session_load
from opencoach.coaching.field_test_suggestion import (
    STARTING_THRESHOLD_DAYS,
    PlannedDay,
    PlannedWeek,
    StartingState,
    TestSuggestion,
    suggest_test,
)

_EASY_TYPES = {"aerobic_easy", "recovery"}
# Métriques mesurées par chaque test (mesures historisées « field_test »).
_TEST_METRICS = {HALF_COOPER: "vma", THRESHOLD_30: "threshold_heart_rate_2"}


def _last_tests(db: Session, athlete_profile_id: UUID, today: date) -> tuple[dict[str, date], bool]:
    """Date du dernier test de chaque genre, et un test déjà prévu ?"""

    from opencoach.database.models import PhysiologicalMeasurement
    from opencoach.database.models import TrainingSession as SessionModel

    last: dict[str, date] = {}
    planned = False
    for row in db.scalars(
        select(SessionModel).where(
            SessionModel.athlete_profile_id == athlete_profile_id,
            SessionModel.type == TEST_TYPE,
        )
    ):
        key = (row.prescription or {}).get("field_test")
        if row.status == "planned" and row.date >= today:
            planned = True
        elif row.status == "completed" and key in _TEST_METRICS:
            last[key] = max(last.get(key, row.date), row.date)
    for key, metric in _TEST_METRICS.items():
        measured = db.scalar(
            select(PhysiologicalMeasurement.measured_at)
            .where(
                PhysiologicalMeasurement.athlete_profile_id == athlete_profile_id,
                PhysiologicalMeasurement.metric == metric,
                PhysiologicalMeasurement.source.in_(("field_test", "lab", "test")),
            )
            .order_by(PhysiologicalMeasurement.measured_at.desc())
            .limit(1)
        )
        if measured is not None:
            last[key] = max(last.get(key, measured), measured)
    return last, planned


def _starting_state(db: Session, athlete_profile_id: UUID, today: date) -> StartingState | None:
    """Programme jeune : son premier lundi et les sorties à pied faites depuis."""

    from datetime import datetime

    from opencoach.database.models import Activity as ActivityModel
    from opencoach.database.models import WeeklyTrainingPlan
    from opencoach.database.repositories.activity_dedup import deduplicate_activities
    from opencoach.training.activity_segments import is_running_sport

    start = db.scalar(
        select(WeeklyTrainingPlan.week_start)
        .where(WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id)
        .order_by(WeeklyTrainingPlan.week_start)
        .limit(1)
    )
    if start is None or (today - start).days >= STARTING_THRESHOLD_DAYS:
        return None
    activities = db.scalars(
        select(ActivityModel).where(
            ActivityModel.athlete_profile_id == athlete_profile_id,
            ActivityModel.start_at >= datetime.combine(start, datetime.min.time()),
            ActivityModel.start_at < datetime.combine(today + timedelta(days=1), datetime.min.time()),
        )
    ).all()
    runs = [item for item in deduplicate_activities(activities) if is_running_sport(item.sport_type)]
    return StartingState(programme_start=start, runs_since_start=len(runs))


def _gentle_block(db: Session, athlete_profile_id: UUID, today: date) -> bool:
    """Reprise, remise en forme, partir de zéro : aucun test pendant le bloc."""

    from opencoach.planning.training_goal import GENTLE_GOALS
    from opencoach.services.training_goal import goal_state

    state = goal_state(db, athlete_profile_id, today)
    if state.current not in GENTLE_GOALS:
        return False
    return state.progress is None or not state.progress.finished


def _goal_test(db: Session, athlete_profile_id: UUID, today: date):
    """« Gagner en vitesse » : demi-Cooper dans les deux dernières semaines du bloc."""

    from opencoach.coaching.field_test_suggestion import GoalTest
    from opencoach.planning.training_goal import GOALS, SPEED
    from opencoach.services.training_goal import goal_state

    state = goal_state(db, athlete_profile_id, today)
    info = GOALS.get(state.current or "")
    if state.current != SPEED or state.started_on is None or info is None or not info.weeks:
        return None
    if state.progress is not None and state.progress.finished:
        return None
    window = state.started_on + timedelta(days=7 * (info.weeks - 2))
    return GoalTest(block_start=state.started_on, window_start=window, goal_label=info.label)


def suggested_test_for(db: Session, athlete_profile_id: UUID, today: date) -> TestSuggestion | None:
    from opencoach.database.models import AthleteConstraint, WeeklyTrainingPlan
    from opencoach.database.models.race import Race
    from opencoach.database.repositories import SqlTrainingSessionRepository

    from opencoach.database.models import PhysiologicalTestProposal

    last, planned = _last_tests(db, athlete_profile_id, today)
    if planned or _gentle_block(db, athlete_profile_id, today):
        return None
    # Une proposition de l'ancien système attend une réponse (carte d'Aujourd'hui) : pas de doublon.
    waiting = db.scalar(
        select(PhysiologicalTestProposal.id).where(
            PhysiologicalTestProposal.athlete_profile_id == athlete_profile_id,
            PhysiologicalTestProposal.decision == "pending",
            PhysiologicalTestProposal.proposed_date >= today,
        ).limit(1)
    )
    if waiting is not None:
        return None
    monday = today - timedelta(days=today.weekday())
    end = monday + timedelta(days=14)
    plans = db.scalars(
        select(WeeklyTrainingPlan).where(
            WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id,
            WeeklyTrainingPlan.week_start >= monday,
            WeeklyTrainingPlan.week_start < end,
        )
    ).all()
    starting = _starting_state(db, athlete_profile_id, today)
    # Sans semaine planifiée, seule la carte d'attente du démarrage reste possible.
    if not plans and starting is None:
        return None
    sessions = SqlTrainingSessionRepository(db).list_sessions_between(athlete_profile_id, monday - timedelta(days=1), end - timedelta(days=1))
    constraints = tuple(
        db.scalars(
            select(AthleteConstraint).where(
                AthleteConstraint.athlete_profile_id == athlete_profile_id,
                AthleteConstraint.start_date < end,
                AthleteConstraint.end_date >= monday,
            )
        )
    )
    weeks = []
    for plan in plans:
        blocked = blocked_training_dates(constraints, plan.week_start)
        days = []
        for offset in range(7):
            day = plan.week_start + timedelta(days=offset)
            todays = [item for item in sessions if item.date == day and item.status not in {"skipped", "cancelled"}]
            easy = next((item for item in todays if item.type in _EASY_TYPES and item.status == "planned" and item.activity_id is None), None)
            days.append(PlannedDay(
                day=day,
                loads=tuple(classify_session_load(item) for item in todays),
                easy_session_id=str(easy.id) if easy is not None else None,
                blocked=day in blocked,
                done=any(item.status == "completed" for item in todays),
            ))
        weeks.append(PlannedWeek(week_start=plan.week_start, week_type=plan.week_type, phase=plan.phase, days=tuple(days)))
    races = tuple(
        db.scalars(
            select(Race.date).where(
                Race.athlete_profile_id == athlete_profile_id,
                Race.status == "planned",
                Race.date >= monday - timedelta(days=7),
            )
        )
    )
    return suggest_test(
        goal_test=_goal_test(db, athlete_profile_id, today),
        today=today,
        weeks=tuple(weeks),
        last_vma_test=last.get(HALF_COOPER),
        last_threshold_test=last.get(THRESHOLD_30),
        race_dates=races,
        starting=starting,
        heavy_days=frozenset(
            item.date for item in sessions
            if item.date < monday and item.status not in {"skipped", "cancelled"}
            and classify_session_load(item) in {"quality", "long", "test"}
        ),
    )
