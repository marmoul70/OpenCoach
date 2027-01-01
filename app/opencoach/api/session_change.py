"""Changer une séance prévue : la déplacer, l'inverser ou l'annuler."""

from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, model_validator
from sqlalchemy.orm import Session

from opencoach.api.session_answers import ChangeAnswer, ChangeOptionsAnswer
from opencoach.api.coaching.dependencies import build_intervals_workout_sync_service
from opencoach.api.coros import CorosWorkoutPushRequest, push_training_session_to_coros
from opencoach.api.profile import get_profile_service
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.coaching.session_change import ChangeKind, is_major
from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository
from opencoach.database.session import get_db
from opencoach.models import TrainingSession
from opencoach.services import ProfileService
from opencoach.services.session_change import (
    ChangeMode,
    SessionChangeError,
    SessionChangeService,
    is_on_watch,
)

router = APIRouter(prefix="/api/training-sessions", tags=["training"])


class SessionChangePayload(BaseModel):
    action: Literal["move", "cancel"]
    target_date: date | None = None
    mode: ChangeMode = "day"
    kind: ChangeKind | None = None

    @model_validator(mode="after")
    def _target_required(self):
        if self.action == "move" and self.target_date is None:
            raise ValueError("Choisis un jour.")
        return self


def get_today() -> date:
    return date.today()


def _service(
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    profile_service: ProfileService = Depends(get_profile_service),
    db: Session = Depends(get_db),
    today: date = Depends(get_today),
) -> SessionChangeService:
    def push(session_id: UUID) -> object:
        return push_training_session_to_coros(
            session_id, CorosWorkoutPushRequest(), athlete_profile_id=athlete_profile_id, db=db
        )

    def sync_intervals(start: date, end: date) -> None:
        build_intervals_workout_sync_service(
            db=db, training_session_repository=SqlTrainingSessionRepository(db)
        ).sync_period(athlete_profile_id=athlete_profile_id, start_date=start, end_date=end, only_sent=True)

    return SessionChangeService(
        db=db,
        athlete_profile_id=athlete_profile_id,
        athlete_provider=profile_service.get_profile,
        today=today,
        push_to_watch=push,
        sync_intervals=sync_intervals,
    )


def _call(action):
    try:
        return action()
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except SessionChangeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


def _session(session: TrainingSession) -> dict:
    return {
        "id": str(session.id),
        "title": session.title,
        "date": session.date.isoformat(),
        "duration_minutes": session.duration_minutes,
        "major": is_major(session),
        "on_watch": is_on_watch(session),
    }


@router.get("/{session_id}/change-options")
def get_change_options(
    session_id: UUID,
    mode: ChangeMode = "day",
    service: SessionChangeService = Depends(_service),
) -> ChangeOptionsAnswer:
    """Jours possibles : selon la forme du jour, ou pour organiser la semaine."""

    session, options = _call(lambda: service.options(session_id, mode))
    state = service.day_state()
    return {
        "session": _session(session),
        "unavailable": state.unavailable,
        "cancel_recommended": mode == "day" and state.unwell and not state.unavailable,
        "options": [
            {
                "kind": option.kind,
                "date": option.date.isoformat(),
                "other": _session(option.other) if option.other is not None else None,
                "warnings": list(option.warnings),
                "recommended": option.recommended,
                "score": option.score,
                "planned_types": [item.type for item in option.planned],
            }
            for option in options
        ],
    }


@router.post("/{session_id}/change")
def change_session(
    session_id: UUID,
    payload: SessionChangePayload,
    service: SessionChangeService = Depends(_service),
) -> ChangeAnswer:
    """Applique le choix ; les jours possibles sont recalculés avant d'écrire."""

    if payload.action == "cancel":
        result = _call(lambda: service.cancel(session_id, payload.mode))
    else:
        result = _call(lambda: service.move(session_id, payload.target_date, payload.mode, payload.kind))
    return {
        "session": _session(result.session),
        "other": _session(result.other) if result.other is not None else None,
        "watch_updated": list(result.watch_updated),
        "watch_manual": list(result.watch_manual),
        "watch_remove": [{"title": title, "date": day} for title, day in result.watch_remove],
    }
