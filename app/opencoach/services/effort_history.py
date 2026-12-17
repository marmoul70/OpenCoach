"""Historique de course à pied de l'athlète, lu pour tous les calculs du coach."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.database.models.activity import Activity
from opencoach.database.models.athlete_profile import AthleteProfile
from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.planning.race_estimate import (
    HISTORY_DAYS,
    PastEffort,
    estimate_race,
    long_run_speed,
)

OUTDOOR_RUNNING = frozenset({"Run", "TrailRun", "Course extérieure", "Trail", "Piste"})
_MIN_SECONDS = 40 * 60


def load_past_efforts(
    db: Session,
    *,
    athlete_profile_id: UUID,
    today: date,
    before: date | None = None,
) -> tuple[PastEffort, ...]:
    """Sorties à pied dehors de l'année, sans doublon entre fournisseurs.

    ``before`` : jour de la course, pour ne jamais l'estimer avec elle-même.
    """

    end = min(today + timedelta(days=1), before or date.max)
    rows = db.execute(
        select(
            Activity.provider,
            Activity.provider_activity_id,
            Activity.name,
            Activity.start_at,
            Activity.start_at_local,
            Activity.distance_m,
            Activity.elevation_gain_m,
            Activity.moving_time_seconds,
        ).where(
            Activity.athlete_profile_id == athlete_profile_id,
            Activity.sport_type.in_(OUTDOOR_RUNNING),
            Activity.start_at >= datetime.combine(end - timedelta(days=HISTORY_DAYS + 2), time.min),
            # Un jour de marge : le jour local est vérifié ensuite.
            Activity.start_at < datetime.combine(end + timedelta(days=1), time.min),
            Activity.moving_time_seconds >= _MIN_SECONDS,
            Activity.distance_m > 0,
        )
    ).all()
    return tuple(
        PastEffort(
            day=(row.start_at_local or row.start_at).date(),
            distance_km=row.distance_m / 1000,
            elevation_gain_m=row.elevation_gain_m or 0.0,
            moving_minutes=row.moving_time_seconds / 60,
            name=row.name or "",
            provider=row.provider,
            provider_activity_id=row.provider_activity_id,
        )
        for row in deduplicate_activities(rows)
        if (row.start_at_local or row.start_at).date() < end
    )


def race_minutes_estimator(
    db: Session,
    *,
    athlete_profile_id: UUID,
    today: date,
) -> Callable[[object], float | None]:
    """Durée attendue d'une course à venir, pour préparer l'athlète.

    L'historique n'est lu qu'une fois, à la première course demandée.
    """

    loaded: tuple[AthleteProfile | None, tuple[PastEffort, ...]] | None = None

    def estimate(race) -> float | None:
        nonlocal loaded
        if loaded is None:
            loaded = (
                db.get(AthleteProfile, athlete_profile_id),
                load_past_efforts(db, athlete_profile_id=athlete_profile_id, today=today),
            )
        profile, efforts = loaded
        result = estimate_race(
            distance_km=race.distance_km,
            elevation_gain_m=race.elevation_gain_m,
            as_of=min(today, race.date - timedelta(days=1)),
            efforts=efforts,
            vma_kmh=profile.vma if profile else None,
            experience=profile.experience if profile else None,
        )
        # Sans effort comparable, la préparation garde ses repères prudents.
        return result.middle_minutes if result is not None and result.efforts else None

    return estimate


def load_long_run_speed(
    db: Session,
    *,
    athlete_profile_id: UUID,
    today: date,
) -> float | None:
    """Vitesse habituelle en sortie longue, en km-effort par heure."""

    return long_run_speed(
        load_past_efforts(db, athlete_profile_id=athlete_profile_id, today=today),
        as_of=today,
    )
