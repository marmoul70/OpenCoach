"""Priorité du bloc et bilan du bloc passé : lecture des mesures de l'athlète.

La priorité est choisie une fois, à la création de la première semaine du
bloc, puis gardée avec chaque semaine (``weekly_training_plans.training_focus``) :
elle ne change pas d'un dimanche à l'autre.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from statistics import median
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.block_review import (
    BlockFacts,
    BlockReview,
    PlanWeek,
    build_block_review,
    last_closed_block,
    split_blocks,
)
from opencoach.coaching.weak_point import (
    MAX_DAYS_TO_RACE,
    MIN_DAYS_TO_RACE,
    Measures,
    TargetRace,
    WeakPoint,
    find_weak_point,
)
from opencoach.database.models import (
    Activity,
    CorosDailyData,
    PhysiologicalMeasurement,
    Race,
    TrainingSession,
    WeeklyTrainingPlan,
)
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.coaching.endurance import usual_drift
from opencoach.planning.weekly.trail_rotation import is_trail_race
from opencoach.planning.weekly.training_focus import BALANCED, FOCUS_LABELS, UNKNOWN, focus_effect
from opencoach.services.climb_efficiency import load_climb_efficiency
from opencoach.services.climb_profile import load_climb_profile
from opencoach.services.coros_fitness_status import FITNESS_CATEGORY
from opencoach.services.effort_history import race_minutes_estimator
from opencoach.services.endurance import load_endurance_outings
from opencoach.services.training_trends import wellness_by_date
from opencoach.training.activity_segments import is_running_sport
from opencoach.training.extra_session import is_extra_session

logger = logging.getLogger(__name__)

# Une VMA testée il y a plus longtemps ne dit plus où est le seuil.
VMA_TEST_DAYS = 112
_HISTORY_WEEKS = 26
_PACE_WINDOW_DAYS = 10
_RESTING_WINDOW_DAYS = 14
_MIN_RESTING_DAYS = 7
# Sans estimation : 6 min 30 par kilomètre-effort.
_MINUTES_PER_KM_EFFORT = 6.5


@dataclass(frozen=True, slots=True)
class FocusStatus:
    key: str
    label: str | None
    reason: str | None
    effect: str | None
    race_name: str
    race_day: date
    # Lundi à partir duquel les séances en tiennent compte.
    applies_from: date


def _monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


def _plan_weeks(db: Session, athlete_profile_id: UUID, until: date) -> list[PlanWeek]:
    rows = db.execute(
        select(
            WeeklyTrainingPlan.week_start, WeeklyTrainingPlan.week_type, WeeklyTrainingPlan.training_focus
        )
        .where(
            WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id,
            WeeklyTrainingPlan.week_start <= until,
            WeeklyTrainingPlan.week_start >= until - timedelta(weeks=_HISTORY_WEEKS),
        )
        .order_by(WeeklyTrainingPlan.week_start)
    ).all()
    return [PlanWeek(start, kind, focus) for start, kind, focus in rows]


def target_race(db: Session, athlete_profile_id: UUID, today: date) -> TargetRace | None:
    """Prochaine course à préparer, assez loin pour corriger quelque chose."""

    races = db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.status == "planned",
            Race.date >= today + timedelta(days=MIN_DAYS_TO_RACE),
            Race.date <= today + timedelta(days=MAX_DAYS_TO_RACE),
        )
        .order_by(Race.date)
    ).all()
    race = next(
        (
            item
            for item in races
            # Une course d'entraînement remplace une sortie longue : rien à préparer.
            if item.distance_km and (item.priority == "primary" or item.race_role != "training")
        ),
        None,
    )
    if race is None:
        return None
    gain = race.elevation_gain_m or 0.0
    minutes = (
        race.target_time_minutes
        or race_minutes_estimator(db, athlete_profile_id=athlete_profile_id, today=today)(race)
        or (race.distance_km + gain / 100) * _MINUTES_PER_KM_EFFORT
    )
    return TargetRace(race.name, race.date, race.distance_km, gain, float(minutes))


def assess(db: Session, athlete_profile_id: UUID, race: TargetRace, today: date) -> WeakPoint:
    profile = load_climb_profile(db, athlete_profile_id=athlete_profile_id)
    drift = usual_drift(load_endurance_outings(db, athlete_profile_id, today=today))
    fade = profile.fade if profile is not None else None
    return find_weak_point(
        race,
        Measures(
            grade_factors=profile.factors if profile is not None else None,
            drift_percent=drift[0] if drift is not None else None,
            race_fade=fade.at(race.expected_minutes) if fade is not None else None,
            threshold_share=_threshold_share(db, athlete_profile_id, today),
        ),
    )


def resolve_focus(db: Session, athlete_profile_id: UUID, week_start: date, *, today: date) -> str | None:
    """Priorité de la semaine ; None = plan sans priorité (semaine déjà créée avant, pas de course)."""

    weeks = _plan_weeks(db, athlete_profile_id, week_start)
    if weeks and weeks[-1].week_start == week_start:
        # Semaine déjà créée : elle garde ce qui a été décidé, même refaite.
        return weeks[-1].focus
    race = target_race(db, athlete_profile_id, max(today, week_start))
    if race is None:
        return None
    weak = assess(db, athlete_profile_id, race, today)
    blocks = split_blocks([*weeks, PlanWeek(week_start, None)])
    kept = next(
        (week.focus for week in reversed(blocks[-1].weeks) if week.focus not in (None, UNKNOWN)), None
    )
    # Gardée tout le bloc, sauf si la course préparée ne s'y prête plus.
    if kept == BALANCED or (kept is not None and weak.finding(kept) is not None):
        return kept
    return weak.key


def focus_for_planning(db: Session, athlete_profile_id: UUID, week_start: date) -> str | None:
    """Pour le moteur : une mesure illisible ne bloque jamais le programme."""

    try:
        return resolve_focus(db, athlete_profile_id, week_start, today=date.today())
    except Exception:
        logger.exception("Priorité du bloc indisponible.")
        return None


def load_focus_status(db: Session, athlete_profile_id: UUID, *, today: date) -> FocusStatus | None:
    """Ce que l'athlète voit ; None sans course à préparer."""

    race = target_race(db, athlete_profile_id, today)
    if race is None:
        return None
    monday = _monday(today)
    weak = assess(db, athlete_profile_id, race, today)
    planned = {
        week.week_start: week.focus
        for week in _plan_weeks(db, athlete_profile_id, monday + timedelta(days=7))
        if week.week_start >= monday
    }
    key, applies = weak.key, monday + timedelta(days=7)
    if planned.get(monday):
        key, applies = planned[monday], monday
    elif planned.get(applies):
        key = planned[applies]
    if key not in FOCUS_LABELS and weak.key != UNKNOWN:
        key = BALANCED
    finding = weak.finding(key)
    if key in FOCUS_LABELS and finding is None:
        key = weak.key
        finding = weak.finding(key)
    trail = is_trail_race(distance_km=race.distance_km, elevation_gain_m=race.elevation_gain_m)
    return FocusStatus(
        key=key,
        label=FOCUS_LABELS.get(key),
        reason=finding.reason if finding is not None else None,
        effect=focus_effect(key, trail=trail) if key in FOCUS_LABELS else None,
        race_name=race.name,
        race_day=race.day,
        applies_from=applies,
    )


def load_block_review(
    db: Session, athlete_profile_id: UUID, *, today: date, focus: FocusStatus | None
) -> BlockReview | None:
    """Bilan du dernier bloc fini ; None s'il n'y en a pas encore."""

    weeks = _plan_weeks(db, athlete_profile_id, today)
    block = last_closed_block(weeks, today=today)
    if block is None:
        return None
    length = len(block.weeks)
    sessions = [
        row
        for row in db.scalars(
            select(TrainingSession).where(
                TrainingSession.athlete_profile_id == athlete_profile_id,
                TrainingSession.date.between(block.start, block.end),
                TrainingSession.type != "rest",
            )
        )
        if not is_extra_session(row)
    ]
    before_start = block.start - timedelta(weeks=length)
    runs = _runs(db, athlete_profile_id, before_start, block.end)
    inside = [minutes for day, minutes in runs if day >= block.start]
    earlier = [minutes for day, minutes in runs if day < block.start]
    climb = load_climb_efficiency(
        db, athlete_profile_id=athlete_profile_id, today=block.end, recent_days=length * 7
    )
    races = db.scalars(
        select(Race.name)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.status == "completed",
            Race.date.between(block.start, block.end),
        )
        .order_by(Race.date)
    ).all()
    return build_block_review(
        BlockFacts(
            block=block,
            today=today,
            planned=len(sessions),
            completed=sum(row.status == "completed" for row in sessions),
            minutes_per_week=sum(inside) / length,
            previous_minutes_per_week=sum(earlier) / length if earlier else None,
            longest_minutes=round(max(inside)) if inside else None,
            previous_longest_minutes=round(max(earlier)) if earlier else None,
            races=tuple(races),
            climb_change=climb.change_percent if climb is not None else None,
            drift=_drift(db, athlete_profile_id, block.start, block.end),
            threshold_pace=_threshold_paces(db, athlete_profile_id, block.start, block.end),
            vma=_vma_change(db, athlete_profile_id, block.start, block.end),
            resting_heart_rate=_resting(db, athlete_profile_id, block.start, block.end),
            next_focus=focus.key if focus is not None else None,
            next_effect=focus.effect if focus is not None else None,
        )
    )


# --- Lectures -----------------------------------------------------------------


def _runs(db: Session, athlete_profile_id: UUID, start: date, end: date) -> list[tuple[date, float]]:
    rows = db.scalars(
        select(Activity).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.start_at >= datetime.combine(start - timedelta(days=1), time.min),
            Activity.start_at < datetime.combine(end + timedelta(days=2), time.min),
        )
    ).all()
    runs = [
        (
            (item.start_at_local or item.start_at).date(),
            (item.moving_time_seconds or item.elapsed_time_seconds or 0) / 60,
        )
        for item in deduplicate_activities(rows)
        if is_running_sport(item.sport_type)
    ]
    return [(day, minutes) for day, minutes in runs if start <= day <= end]


def _paces(db: Session, athlete_profile_id: UUID, start: date, end: date) -> list[float]:
    """Allure au seuil relevée par la montre, jour par jour."""

    rows = db.scalars(
        select(CorosDailyData.payload).where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == FITNESS_CATEGORY,
            CorosDailyData.metric_date.between(start, end),
        )
    ).all()
    return [
        float(pace)
        for payload in rows
        if isinstance(pace := (payload or {}).get("threshold_pace_seconds_per_km"), (int, float)) and pace > 0
    ]


def _threshold_paces(
    db: Session, athlete_profile_id: UUID, start: date, end: date
) -> tuple[float, float] | None:
    window = timedelta(days=_PACE_WINDOW_DAYS)
    before = _paces(db, athlete_profile_id, start - window, start + timedelta(days=3))
    after = _paces(db, athlete_profile_id, end - window, end)
    return (median(before), median(after)) if before and after else None


def _threshold_share(db: Session, athlete_profile_id: UUID, today: date) -> float | None:
    """Seuil / VMA, seulement si la VMA vient d'un test récent : estimée, elle fausserait tout."""

    vma = db.scalar(
        select(PhysiologicalMeasurement)
        .where(
            PhysiologicalMeasurement.athlete_profile_id == athlete_profile_id,
            PhysiologicalMeasurement.metric == "vma",
        )
        .order_by(PhysiologicalMeasurement.measured_at.desc(), PhysiologicalMeasurement.created_at.desc())
        .limit(1)
    )
    if (
        vma is None
        or vma.source != "field_test"
        or not vma.value
        or (today - vma.measured_at).days > VMA_TEST_DAYS
    ):
        return None
    paces = _paces(db, athlete_profile_id, today - timedelta(days=_PACE_WINDOW_DAYS), today)
    return 3600 / median(paces) / vma.value if paces else None


def _vma_change(db: Session, athlete_profile_id: UUID, start: date, end: date) -> tuple[float, float] | None:
    rows = db.execute(
        select(PhysiologicalMeasurement.measured_at, PhysiologicalMeasurement.value)
        .where(
            PhysiologicalMeasurement.athlete_profile_id == athlete_profile_id,
            PhysiologicalMeasurement.metric == "vma",
            PhysiologicalMeasurement.measured_at <= end,
        )
        .order_by(PhysiologicalMeasurement.measured_at, PhysiologicalMeasurement.created_at)
    ).all()
    before = [value for day, value in rows if day < start]
    during = [value for day, value in rows if day >= start]
    return (float(before[-1]), float(during[-1])) if before and during else None


def _drift(db: Session, athlete_profile_id: UUID, start: date, end: date) -> tuple[float, float] | None:
    outings = [
        item
        for item in load_endurance_outings(db, athlete_profile_id, today=end)
        if item.day <= end and not item.hot
    ]
    before = [item.drift_percent for item in outings if item.day < start][-8:]
    during = [item.drift_percent for item in outings if item.day >= start]
    if len(before) < 3 or len(during) < 2:
        return None
    return median(before), median(during)


def _resting(db: Session, athlete_profile_id: UUID, start: date, end: date) -> tuple[float, float] | None:
    window = timedelta(days=_RESTING_WINDOW_DAYS)
    rows = wellness_by_date(db, athlete_profile_id, start - window, end)["resting_hr"]
    before = [float(row.resting_hr) for day, row in rows.items() if day < start]
    after = [float(row.resting_hr) for day, row in rows.items() if day > end - window]
    if min(len(before), len(after)) < _MIN_RESTING_DAYS:
        return None
    return median(before), median(after)
