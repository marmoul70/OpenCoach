"""Lit les relevés de la montre et applique la VMA validée par l'athlète."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.pace_suggestion import WINDOW_DAYS, PaceSuggestion, suggest_vma
from opencoach.database.models import AthleteProfile, CorosDailyData, PhysiologicalMeasurement
from opencoach.services.coros_fitness_status import FITNESS_CATEGORY


def load_pace_suggestion(
    db: Session, athlete_profile_id: UUID, *, today: date | None = None
) -> PaceSuggestion | None:
    day = today or date.today()
    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None or not profile.vma:
        return None
    rows = db.execute(
        select(CorosDailyData.metric_date, CorosDailyData.payload).where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == FITNESS_CATEGORY,
            CorosDailyData.metric_date > day - timedelta(days=WINDOW_DAYS),
        )
    ).all()
    measured_at = db.scalar(
        select(PhysiologicalMeasurement.measured_at)
        .where(
            PhysiologicalMeasurement.athlete_profile_id == athlete_profile_id,
            PhysiologicalMeasurement.metric == "vma",
        )
        .order_by(PhysiologicalMeasurement.measured_at.desc())
        .limit(1)
    )
    return suggest_vma(
        readings=[
            (metric_date, pace)
            for metric_date, payload in rows
            if isinstance(pace := (payload or {}).get("threshold_pace_seconds_per_km"), (int, float))
        ],
        current_vma_kmh=float(profile.vma),
        today=day,
        vma_measured_at=measured_at,
    )


def apply_pace_suggestion(
    db: Session, athlete_profile_id: UUID, *, vma_kmh: float, today: date | None = None
) -> bool:
    """Enregistre la VMA proposée ; faux si ce n'est plus la proposition du moment."""

    day = today or date.today()
    suggestion = load_pace_suggestion(db, athlete_profile_id, today=day)
    if suggestion is None or abs(suggestion.proposed_vma_kmh - vma_kmh) > 0.05:
        return False
    profile = db.get(AthleteProfile, athlete_profile_id)
    profile.vma = suggestion.proposed_vma_kmh
    db.add(
        PhysiologicalMeasurement(
            athlete_profile_id=athlete_profile_id,
            metric="vma",
            value=suggestion.proposed_vma_kmh,
            measured_at=day,
            protocol="allure au seuil COROS",
            source="device",
            confidence="medium",
            notes=f"Proposition validée (avant : {suggestion.current_vma_kmh:g} km/h).",
        )
    )
    db.commit()
    return True
