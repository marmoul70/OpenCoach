"""Rassemble ce qui entoure une séance pour dire pourquoi elle tombe ce jour-là."""

from __future__ import annotations

import logging
from datetime import timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.session_purpose import PurposeInputs, PurposeRace, session_purpose
from opencoach.database.models import Race, WeeklyTrainingPlan
from opencoach.database.models import TrainingSession as SessionRecord
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.models import TrainingSession

logger = logging.getLogger(__name__)

LONG_RUN_LOOKBACK_DAYS = 35


def load_session_purpose(
    db: Session,
    athlete_profile_id: UUID,
    session: TrainingSession,
) -> str | None:
    """Le rôle de la séance dans sa semaine ; None en cas de doute (texte générique)."""

    try:
        monday = session.date - timedelta(days=session.date.weekday())
        week = tuple(
            item
            for item in SqlTrainingSessionRepository(db).list_sessions_between(
                athlete_profile_id, monday - timedelta(days=1), monday + timedelta(days=7)
            )
            if item.status != "cancelled"
        )
        plan = db.scalar(
            select(WeeklyTrainingPlan).where(
                WeeklyTrainingPlan.athlete_profile_id == athlete_profile_id,
                WeeklyTrainingPlan.week_start == monday,
            )
        )
        previous_long = db.scalar(
            select(SessionRecord.duration_minutes)
            .where(
                SessionRecord.athlete_profile_id == athlete_profile_id,
                SessionRecord.type == "long_endurance",
                SessionRecord.status != "cancelled",
                SessionRecord.date < session.date,
                SessionRecord.date >= session.date - timedelta(days=LONG_RUN_LOOKBACK_DAYS),
            )
            .order_by(SessionRecord.date.desc())
            .limit(1)
        )
        race = db.scalar(
            select(Race)
            .where(
                Race.athlete_profile_id == athlete_profile_id,
                Race.date >= session.date,
                Race.status == "planned",
            )
            .order_by(Race.date)
            .limit(1)
        )
        return session_purpose(
            PurposeInputs(
                session=session,
                week=week,
                phase=plan.phase if plan else None,
                phase_week=plan.phase_week_index if plan else None,
                week_type=plan.week_type if plan else None,
                focus=plan.training_focus if plan else None,
                previous_long_minutes=previous_long,
                race=(
                    PurposeRace(race.name, race.date, race.distance_km, race.elevation_gain_m)
                    if race is not None
                    else None
                ),
            )
        )
    except Exception:
        # Le texte générique reste affiché.
        logger.exception("Rôle de la séance indisponible.")
        return None
