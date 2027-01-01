"""Débrief étape par étape d'une séance faite : chaque partie face au programme.

Calculé à la lecture à partir des tours et des courbes de la montre : rien n'est
enregistré, les débriefs déjà gardés ne changent pas.
"""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from opencoach.api.session_answers import SessionStepsAnswer
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.step_review import DoneStep, review_steps
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.database.repositories.sql_activity import SqlActivityRepository
from opencoach.database.repositories.sql_activity_detail import SqlActivityDetailRepository
from opencoach.training.heart_rate_quality import without_unreliable_heart_rate
from opencoach.database.session import get_db
from opencoach.models import ActivityDetail
from opencoach.training.activity_segments import is_running_sport

router = APIRouter(prefix="/api/training-sessions", tags=["training-sessions"])

# Pas de découpage pour le renfo, la souplesse ou une séance sans étapes.
_SKIPPED_TYPES = frozenset({
    "strength_lower_body", "strength_core", "mobility", "rest", "extra",
})


@router.get("/{session_id}/steps")
def session_steps(
    session_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    db: Session = Depends(get_db),
) -> SessionStepsAnswer:
    session = SqlTrainingSessionRepository(db).get_session(athlete_profile_id, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    if (
        session.activity_id is None
        or session.type in _SKIPPED_TYPES
        or not is_running_sport(session.sport_type)
    ):
        return {"review": None}
    detail = SqlActivityDetailRepository(db).get_activity_detail(athlete_profile_id, session.activity_id)
    if detail is None:
        return {"review": None}
    # FC douteuse : les étapes sont jugées à l'allure et à la durée, sans FC.
    activity = SqlActivityRepository(db).get_activity(athlete_profile_id, session.activity_id)
    _, detail, quality = without_unreliable_heart_rate(activity, detail)
    review = review_steps(
        session.type,
        session.prescription,
        done_laps(detail, with_heart_rate=quality.reliable),
        time=_stream(detail, "time"),
        heart_rate=_stream(detail, "heartrate"),
        distance=_stream(detail, "distance"),
    )
    return {
        "review": review.to_dict() if review else None,
        "heart_rate_issue": quality.reason,
    }


def done_laps(detail: ActivityDetail, *, with_heart_rate: bool = True) -> list[DoneStep]:
    laps = []
    for lap in detail.intervals:
        seconds = lap.moving_time_seconds or lap.elapsed_time_seconds or (lap.end_time_seconds - lap.start_time_seconds)
        laps.append(DoneStep(
            seconds=float(seconds or 0),
            meters=lap.distance_m,
            average_heart_rate=lap.average_heart_rate if with_heart_rate else None,
            max_heart_rate=lap.max_heart_rate if with_heart_rate else None,
        ))
    return laps


def _stream(detail: ActivityDetail, name: str) -> list:
    stream = getattr(detail.streams, "heartrate" if name == "heartrate" else name, None)
    return list(stream.data) if stream is not None else []
