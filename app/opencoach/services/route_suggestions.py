"""Boucles proposées pour une séance ou une distance : allure, recherches.

Une recherche dure quelques secondes sur la VM, jusqu'à deux minutes si
le service d'itinéraires public prend le relais : elle tourne dans un fil à part et
l'écran suit son avancement. Une seule à la fois, gardée en mémoire.
"""

from __future__ import annotations

import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from statistics import median
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models import Activity, TrainingSession
from opencoach.integrations.route_planner import LoopRouter, elevations
from opencoach.planning.route_suggestion import (
    MAX_DISTANCE_GAP,
    RoutingUnavailable,
    Surface,
    Suggestion,
    suggest_loops,
)
from opencoach.services.training_trends import RUNNING_SPORT_TYPES

logger = logging.getLogger(__name__)

MIN_DISTANCE_KM = 3.0
MAX_DISTANCE_KM = 50.0
_TRAIL_SPORT_TYPES = frozenset({"TrailRun", "Trail"})
_SESSION_DAYS = 14
_PACE_DAYS = 120
_MIN_OUTING_SECONDS = 40 * 60
_MIN_OUTINGS = 3
# Allure prudente sans assez de sorties : 9 km-effort par heure.
_DEFAULT_SPEED = 9.0
_JOB_LIFETIME_S = 3 * 3600


# --- Allure et séances ----------------------------------------------------


@dataclass(frozen=True, slots=True)
class OutingPace:
    """Vitesse en km-effort par heure (100 m de D+ = 1 km) et relief habituel."""

    speed: float
    trail_gain_per_km: float
    road_gain_per_km: float
    personal: bool

    def distance_km(self, minutes: float, gain_m: float) -> float:
        return max(MIN_DISTANCE_KM, self.speed * minutes / 60 - gain_m / 100)

    def minutes(self, distance_km: float, gain_m: float | None) -> int:
        return round((distance_km + (gain_m or 0.0) / 100) / self.speed * 60)


@dataclass(frozen=True, slots=True)
class SessionTarget:
    session_id: UUID
    date: date
    title: str
    duration_minutes: int
    distance_km: float
    elevation_gain_m: int
    # Faux : D+ habituel de l'athlète, la séance n'en fixe pas.
    elevation_planned: bool


def load_outing_pace(db: Session, *, athlete_profile_id: UUID, today: date) -> OutingPace:
    rows = db.execute(
        select(Activity.sport_type, Activity.distance_m, Activity.moving_time_seconds, Activity.elevation_gain_m).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.sport_type.in_(RUNNING_SPORT_TYPES),
            Activity.start_at >= datetime.combine(today - timedelta(days=_PACE_DAYS), datetime.min.time()),
            Activity.moving_time_seconds >= _MIN_OUTING_SECONDS,
            Activity.distance_m >= 5000,
        )
    ).all()
    speeds = [(distance / 1000 + (gain or 0) / 100) / (seconds / 3600) for _, distance, seconds, gain in rows]

    def relief(trail: bool, default: float) -> float:
        values = [
            gain / (distance / 1000)
            for sport, distance, _, gain in rows
            if gain is not None and (sport in _TRAIL_SPORT_TYPES) == trail
        ]
        return median(values) if len(values) >= _MIN_OUTINGS else default

    personal = len(speeds) >= _MIN_OUTINGS
    return OutingPace(
        speed=median(speeds) if personal else _DEFAULT_SPEED,
        trail_gain_per_km=relief(True, 20.0),
        road_gain_per_km=relief(False, 8.0),
        personal=personal,
    )


def upcoming_targets(db: Session, *, athlete_profile_id: UUID, pace: OutingPace, today: date) -> list[SessionTarget]:
    """Séances de course à pied prévues dans les deux semaines."""

    sessions = db.scalars(
        select(TrainingSession)
        .where(
            TrainingSession.athlete_profile_id == athlete_profile_id,
            TrainingSession.status == "planned",
            TrainingSession.sport_type.in_(RUNNING_SPORT_TYPES),
            TrainingSession.type.not_in(("rest", "race")),
            TrainingSession.duration_minutes > 0,
            TrainingSession.date >= today,
            TrainingSession.date <= today + timedelta(days=_SESSION_DAYS),
        )
        .order_by(TrainingSession.date)
    )
    targets = []
    for session in sessions:
        gain = session.elevation_gain_m
        if gain is None:
            per_km = pace.trail_gain_per_km if session.sport_type in _TRAIL_SPORT_TYPES else pace.road_gain_per_km
            flat = session.distance_km or pace.speed * session.duration_minutes / 60 / (1 + per_km / 100)
            gain = flat * per_km
        distance = session.distance_km or pace.distance_km(session.duration_minutes, gain)
        targets.append(
            SessionTarget(
                session_id=session.id,
                date=session.date,
                title=session.title,
                duration_minutes=session.duration_minutes,
                distance_km=round(min(MAX_DISTANCE_KM, max(MIN_DISTANCE_KM, distance)) * 2) / 2,
                elevation_gain_m=round(gain / 10) * 10,
                elevation_planned=session.elevation_gain_m is not None,
            )
        )
    return targets


# --- Recherches -----------------------------------------------------------


@dataclass(slots=True)
class SuggestionJob:
    id: UUID
    athlete_profile_id: UUID
    distance_km: float
    elevation_gain_m: float
    tolerance: float
    surface: Surface
    pace: OutingPace
    created: float = field(default_factory=time.monotonic)
    step: int = 0
    total: int = 1
    done: bool = False
    cancelled: bool = False
    problem: str | None = None
    suggestions: list[Suggestion] = field(default_factory=list)


class _Cancelled(Exception):
    pass


_jobs: dict[UUID, SuggestionJob] = {}
_lock = threading.Lock()
# Une recherche à la fois : le service public limite le débit.
_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="boucles")


def start_job(
    *,
    athlete_profile_id: UUID,
    start: tuple[float, float],
    distance_km: float,
    elevation_gain_m: float,
    tolerance: float,
    surface: Surface,
    pace: OutingPace,
) -> SuggestionJob:
    """Lance une recherche ; celle en cours du même athlète est abandonnée."""

    job = SuggestionJob(uuid4(), athlete_profile_id, distance_km, elevation_gain_m, tolerance, surface, pace)
    with _lock:
        for key, other in list(_jobs.items()):
            if other.athlete_profile_id == athlete_profile_id:
                other.cancelled = True
                del _jobs[key]
            elif job.created - other.created > _JOB_LIFETIME_S:
                del _jobs[key]
        _jobs[job.id] = job
    _pool.submit(_run, job, start)
    return job


def get_job(job_id: UUID, *, athlete_profile_id: UUID) -> SuggestionJob | None:
    job = _jobs.get(job_id)
    return job if job is not None and job.athlete_profile_id == athlete_profile_id else None


def _run(job: SuggestionJob, start: tuple[float, float]) -> None:
    def progress(step: int, total: int, best: list[Suggestion]) -> None:
        if job.cancelled:
            raise _Cancelled
        job.step, job.total = step, total
        # En cours de route, pas d'ébauche loin de la distance demandée.
        job.suggestions = [
            item for item in best if abs(item.distance_km - job.distance_km) <= MAX_DISTANCE_GAP * job.distance_km
        ]

    try:
        if job.cancelled:
            return
        router = LoopRouter(start, surface=job.surface)
        job.suggestions = suggest_loops(
            start,
            distance_km=job.distance_km,
            elevation_gain_m=job.elevation_gain_m,
            elevations=elevations,
            route=router,
            min_routes=router.min_routes,
            max_routes=router.max_routes,
            tolerance=job.tolerance,
            surface=job.surface,
            progress=progress,
        )
        if not job.suggestions:
            job.problem = "Aucune boucle trouvée depuis ce départ : essaie un autre endroit ou une autre distance."
    except _Cancelled:
        pass
    except RoutingUnavailable as exc:
        job.problem = str(exc)
    except Exception:
        logger.exception("Recherche de boucle en échec")
        job.problem = "La recherche a échoué. Réessaie dans un instant."
    finally:
        job.done = True
