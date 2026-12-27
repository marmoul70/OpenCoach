"""Objectif sans course : lecture et choix (règles dans planning/training_goal.py)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, AthleteProfile, Race
from opencoach.physiology.profile_estimates import vma_from_race
from opencoach.planning.training_goal import (
    GOALS,
    RACE_GOAL_DISTANCES,
    TIME_TRIAL_MIN_DAYS,
    TIME_TRIAL_ROLE,
    GoalProgress,
    GENTLE_GOALS,
    goal_for_week,
    is_race_goal,
    monday,
    progress,
    race_goal_progress,
    start_of_new_goal,
    time_trial_date,
    time_trial_name,
    valid_time_trial_date,
)


class GoalError(ValueError):
    """Objectif inconnu ou pas encore pris en charge."""


@dataclass(frozen=True, slots=True)
class GoalState:
    # Objectif de la semaine en cours (None = jamais choisi).
    current: str | None
    # Objectif choisi qui commence lundi prochain, s'il diffère.
    upcoming: str | None
    started_on: date | None
    progress: GoalProgress | None
    # Prochaine course principale : elle passe devant l'objectif (sauf le
    # chrono créé par l'objectif lui-même).
    primary_race: Race | None
    # Chrono de l'objectif 5 km / 10 km (à venir ou couru).
    time_trial: Race | None = None
    # Objectif 5 km / 10 km sans chrono (supprimé depuis Courses).
    time_trial_missing: bool = False


def _profile(db: Session, athlete_profile_id: UUID) -> AthleteProfile:
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        raise GoalError("Profil introuvable.")
    return profile


def next_primary_race(db: Session, athlete_profile_id: UUID, today: date) -> Race | None:
    return db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.priority == "primary",
            Race.status == "planned",
            Race.date >= today,
        )
        .order_by(Race.date)
        .limit(1)
    ).first()


def goal_state(db: Session, athlete_profile_id: UUID, today: date) -> GoalState:
    profile = _profile(db, athlete_profile_id)
    current = goal_for_week(
        profile.training_goal, profile.training_goal_previous, profile.training_goal_started_on, today,
    )
    upcoming = profile.training_goal if profile.training_goal != current else None
    started_on = profile.training_goal_started_on if upcoming is None else None
    # Le chrono existe dès le choix, même si l'objectif commence lundi.
    race_goal = upcoming if is_race_goal(upcoming) else current if is_race_goal(current) else None
    trial = time_trial_race(db, athlete_profile_id, profile.training_goal_started_on or today) if race_goal else None
    state_progress = progress(current, started_on, today) if current and started_on else None
    if is_race_goal(current) and started_on and trial is not None:
        state_progress = race_goal_progress(started_on, trial.date, trial.status != "planned", today)
    return GoalState(
        current=current,
        upcoming=upcoming,
        started_on=started_on,
        progress=state_progress,
        primary_race=next_primary_race(db, athlete_profile_id, today),
        time_trial=trial,
        time_trial_missing=race_goal is not None and trial is None,
    )


def time_trial_race(db: Session, athlete_profile_id: UUID, since: date) -> Race | None:
    """Dernier chrono créé par un objectif, depuis le début du bloc."""

    return db.scalars(
        select(Race)
        .where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.race_role == TIME_TRIAL_ROLE,
            Race.priority == "primary",
            Race.date >= since,
        )
        .order_by(Race.date.desc())
        .limit(1)
    ).first()


def _drop_planned_time_trials(db: Session, athlete_profile_id: UUID, today: date) -> None:
    for race in db.scalars(
        select(Race).where(
            Race.athlete_profile_id == athlete_profile_id,
            Race.race_role == TIME_TRIAL_ROLE,
            Race.status == "planned",
            Race.date >= today,
        )
    ):
        db.delete(race)


def choose_goal(
    db: Session,
    athlete_profile_id: UUID,
    goal: str,
    today: date,
    *,
    trial_date: date | None = None,
) -> tuple[GoalState, Race | None]:
    """Enregistre un objectif : la semaine en cours garde le sien.

    5 km / 10 km : crée le chrono, une course principale de rôle
    « time_trial » (le moteur la prépare comme une course). Rend aussi le
    chrono créé, pour que l'appel refasse la semaine si besoin.
    """

    info = GOALS.get(goal)
    if info is None:
        raise GoalError("Objectif inconnu.")
    if not info.available:
        raise GoalError("Cet objectif arrive bientôt.")
    primary = next_primary_race(db, athlete_profile_id, today)
    if primary is not None and primary.race_role != TIME_TRIAL_ROLE:
        raise GoalError("Tu as déjà une course principale prévue : le coach la prépare, elle passe devant les objectifs.")
    if trial_date is not None and not valid_time_trial_date(trial_date, today):
        raise GoalError("Choisis une date entre 3 semaines et 6 mois.")
    profile = _profile(db, athlete_profile_id)
    current = goal_for_week(
        profile.training_goal, profile.training_goal_previous, profile.training_goal_started_on, today,
    )
    pending = profile.training_goal if profile.training_goal != current else None
    keep_trial = goal == current and pending is None and is_race_goal(goal)
    if not keep_trial:
        _drop_planned_time_trials(db, athlete_profile_id, today)
    if goal == current:
        # Revenir à l'objectif en cours annule un changement prévu.
        profile.training_goal = goal
        profile.training_goal_previous = None
        if profile.training_goal_started_on is not None and profile.training_goal_started_on > today:
            profile.training_goal_started_on = None
    else:
        profile.training_goal_previous = current
        profile.training_goal = goal
        profile.training_goal_started_on = start_of_new_goal(today, had_goal=current is not None)
    created = None
    if is_race_goal(goal) and (not keep_trial or time_trial_race(db, athlete_profile_id, today) is None):
        start = profile.training_goal_started_on or today
        day = trial_date or time_trial_date(start, info.weeks or 8)
        if trial_date is None and (day - today).days < TIME_TRIAL_MIN_DAYS:
            # Chrono reprogrammé en fin de bloc : le dimanche, trois semaines plus tard au moins.
            earliest = today + timedelta(days=TIME_TRIAL_MIN_DAYS)
            day = earliest + timedelta(days=(6 - earliest.weekday()) % 7)
        created = Race(
            athlete_profile_id=athlete_profile_id,
            date=day,
            name=time_trial_name(goal),
            location="",
            race_type="road",
            priority="primary",
            distance_km=RACE_GOAL_DISTANCES[goal],
            race_role=TIME_TRIAL_ROLE,
            status="planned",
            notes="",
        )
        db.add(created)
    db.commit()
    return goal_state(db, athlete_profile_id, today), created


@dataclass(frozen=True, slots=True)
class ChronoResult:
    distance_km: float
    time_minutes: int
    vma: float | None
    current_vma: float | None
    applied: bool


def _chrono_protocol(race: Race) -> str:
    return f"Chrono {race.distance_km:g} km"


def chrono_result(db: Session, athlete_profile_id: UUID, race: Race | None) -> ChronoResult | None:
    """Temps du chrono couru et VMA qu'il donne (jamais appliquée seule)."""

    from opencoach.database.models import PhysiologicalMeasurement

    if race is None or race.status != "completed" or not race.actual_time_minutes:
        return None
    distance = race.actual_distance_km or race.distance_km
    profile = _profile(db, athlete_profile_id)
    applied = db.scalar(
        select(PhysiologicalMeasurement.id).where(
            PhysiologicalMeasurement.athlete_profile_id == athlete_profile_id,
            PhysiologicalMeasurement.metric == "vma",
            PhysiologicalMeasurement.protocol == _chrono_protocol(race),
            PhysiologicalMeasurement.measured_at == race.date,
        ).limit(1)
    ) is not None
    return ChronoResult(
        distance_km=distance,
        time_minutes=race.actual_time_minutes,
        vma=vma_from_race(distance, race.actual_time_minutes * 60),
        current_vma=profile.vma,
        applied=applied,
    )


def apply_chrono_vma(db: Session, athlete_profile_id: UUID, today: date) -> ChronoResult:
    """Met la VMA du profil à celle du chrono, au toucher de l'athlète."""

    from opencoach.database.models import PhysiologicalMeasurement

    state = goal_state(db, athlete_profile_id, today)
    result = chrono_result(db, athlete_profile_id, state.time_trial)
    if result is None or result.vma is None:
        raise GoalError("Pas encore de chrono à lire : note ton temps sur la page du chrono.")
    if result.applied:
        raise GoalError("Cette VMA est déjà appliquée.")
    profile = _profile(db, athlete_profile_id)
    before = profile.vma
    profile.vma = result.vma
    race = state.time_trial
    db.add(PhysiologicalMeasurement(
        athlete_profile_id=athlete_profile_id, metric="vma", value=float(result.vma), measured_at=race.date,
        protocol=_chrono_protocol(race), source="field_test", confidence="medium",
        notes=f"D'après ton chrono (avant : {before:g})." if before else "D'après ton chrono.",
    ))
    db.commit()
    return chrono_result(db, athlete_profile_id, race)


def goal_for_planning(db: Session, athlete_profile_id: UUID, week_start: date) -> str | None:
    """Objectif lu par le moteur pour la semaine qui commence ``week_start``."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return None
    return goal_for_week(
        profile.training_goal, profile.training_goal_previous, profile.training_goal_started_on, week_start,
    )


FINISHED_BLOCK_WEEK = 99
# Semaine comptée comme faite : au moins deux jours avec une sortie à pied.
WEEK_DONE_RUN_DAYS = 2
_RUN_SPORTS = frozenset({"Run", "TrailRun", "Course extérieure", "Course sur tapis", "Trail", "Piste", "running", "trail_running"})


def _weeks_done(db: Session, athlete_profile_id: UUID, started_on: date, until: date) -> int:
    """Semaines du bloc (avant ``until``) avec au moins deux jours de course."""

    if until <= started_on:
        return 0
    rows = db.execute(
        select(Activity.start_at, Activity.sport_type).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.start_at >= datetime.combine(started_on, time.min),
            Activity.start_at < datetime.combine(until, time.min),
        )
    ).all()
    days_by_week: dict[int, set[date]] = {}
    for start_at, sport in rows:
        if sport not in _RUN_SPORTS:
            continue
        day = start_at.date()
        days_by_week.setdefault((day - started_on).days // 7, set()).add(day)
    return sum(1 for days in days_by_week.values() if len(days) >= WEEK_DONE_RUN_DAYS)


def goal_week_for_planning(db: Session, athlete_profile_id: UUID, week_start: date) -> int | None:
    """Semaine du bloc de l'objectif (1 = la première), ou None si inconnue."""

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None or profile.training_goal is None or profile.training_goal_started_on is None:
        return None
    week = (monday(week_start) - profile.training_goal_started_on).days // 7 + 1
    if week >= 1:
        if profile.training_goal in GENTLE_GOALS:
            # Reprise, remise en forme, partir de zéro : une étape n'est franchie
            # qu'après une semaine faite (refaire une semaine n'est pas un échec).
            return 1 + _weeks_done(db, athlete_profile_id, profile.training_goal_started_on, monday(week_start))
        return week
    # L'objectif d'avant vaut encore jusqu'au lundi : sa semaine n'est pas connue,
    # il est lu comme un bloc déjà avancé (volume plein, marche-course finie),
    # jamais comme une première semaine qui couperait le volume de moitié.
    return FINISHED_BLOCK_WEEK if profile.training_goal_previous is not None else None
