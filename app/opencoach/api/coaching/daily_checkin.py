"""API du check-in quotidien de l'athlète.

Quand ça ne va pas et qu'une séance est prévue, le coach demande une
décision : changer la séance (``api/session_change.py`` : déplacer,
inverser ou annuler) ou la garder. Il ne réécrit jamais la séance.
"""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    status,
)
from pydantic import (
    BaseModel,
    Field,
)

from opencoach.authentication.dependencies import (
    get_current_athlete_profile_id,
)
from opencoach.coaching.daily_adaptation import (
    CoachAdaptationProposal,
)
from opencoach.coaching.daily_checkin import (
    AthleteDailyCheckIn,
    BodySide,
    PainArea,
    PainLocation,
)
from opencoach.coaching.daily_checkin_policy import (
    assess_daily_checkin,
)
from opencoach.coaching.daily_adaptation_service import (
    build_daily_adaptation_proposal,
)

from opencoach.models import TrainingSession
from opencoach.database.repositories.daily_adaptation import (
    DailyAdaptationRepository,
)
from opencoach.database.repositories.daily_checkin import (
    DailyCheckInRepository,
)
from opencoach.database.repositories.sql_training_session import (
    SqlTrainingSessionRepository,
)

from .dependencies import (
    get_daily_adaptation_repository,
    get_daily_checkin_repository,
    get_training_session_repository,
)


router = APIRouter(
    prefix="/api/coach/check-in",
    tags=["coach-check-in"],
)


class PainLocationPayload(BaseModel):
    """Localisation d'une douleur déclarée."""

    area: PainArea

    side: BodySide = (
        BodySide.NOT_APPLICABLE
    )


class DailyCheckInPayload(BaseModel):
    """Données saisies par l'athlète."""

    energy_rating: int = Field(
        ge=1,
        le=5,
    )

    pain_wellness_rating: int = Field(
        ge=1,
        le=5,
    )

    illness: bool = False
    unavailable: bool = False

    pain_locations: tuple[
        PainLocationPayload,
        ...
    ] = ()

    note: str | None = Field(
        default=None,
        max_length=1000,
    )


class PainLocationResponse(BaseModel):
    """Localisation exposée par l'API."""

    area: PainArea
    side: BodySide


class DailyCheckInResponse(BaseModel):
    """Check-in quotidien exposé par l'API."""

    id: UUID
    date: date

    energy_rating: int
    pain_wellness_rating: int

    illness: bool
    unavailable: bool

    pain_locations: tuple[
        PainLocationResponse,
        ...
    ]

    note: str | None


class AdaptationProposalResponse(BaseModel):
    """Proposition du coach exposée au frontend."""

    id: UUID
    checkin_id: UUID

    reason: str
    recommendation: str
    decision: str

    awaiting_athlete_decision: bool
    adaptation_authorized: bool


class PlannedSessionResponse(BaseModel):
    """Séance encore à faire aujourd'hui."""

    id: UUID
    title: str
    duration_minutes: int


class DailyCheckInStateResponse(BaseModel):
    """État complet du dialogue quotidien."""

    checkin: DailyCheckInResponse

    planned_sessions: list[PlannedSessionResponse] = []

    adaptation: (
        AdaptationProposalResponse
        | None
    ) = None


def _checkin_response(
    checkin: AthleteDailyCheckIn,
) -> DailyCheckInResponse:
    if checkin.id is None:
        raise RuntimeError(
            "Un check-in persisté doit posséder un identifiant."
        )

    return DailyCheckInResponse(
        id=checkin.id,
        date=checkin.date,
        energy_rating=(
            checkin.energy_rating
        ),
        pain_wellness_rating=(
            checkin.pain_wellness_rating
        ),
        illness=checkin.illness,
        unavailable=checkin.unavailable,
        pain_locations=tuple(
            PainLocationResponse(
                area=location.area,
                side=location.side,
            )
            for location
            in checkin.pain_locations
        ),
        note=checkin.note,
    )


def _adaptation_response(
    proposal: CoachAdaptationProposal,
) -> AdaptationProposalResponse:
    if proposal.id is None:
        raise RuntimeError(
            "Une proposition persistée doit posséder "
            "un identifiant."
        )

    return AdaptationProposalResponse(
        id=proposal.id,
        checkin_id=proposal.checkin_id,
        reason=proposal.reason,
        recommendation=(
            proposal.recommendation
        ),
        decision=proposal.decision.value,
        awaiting_athlete_decision=(
            proposal.awaiting_athlete_decision
        ),
        adaptation_authorized=(
            proposal.adaptation_authorized
        ),
    )


def _state_response(
    *,
    checkin: AthleteDailyCheckIn,
    proposal: (
        CoachAdaptationProposal
        | None
    ),
    planned_sessions: list[TrainingSession],
) -> DailyCheckInStateResponse:
    # Sans séance prévue, il n'y a rien à décider.
    if (
        proposal is not None
        and proposal.awaiting_athlete_decision
        and not planned_sessions
    ):
        proposal = None

    return DailyCheckInStateResponse(
        checkin=_checkin_response(
            checkin
        ),
        planned_sessions=[
            PlannedSessionResponse(
                id=session.id,
                title=session.title,
                duration_minutes=session.duration_minutes,
            )
            for session in planned_sessions
            if session.id is not None
        ],
        adaptation=(
            _adaptation_response(
                proposal
            )
            if proposal is not None
            else None
        ),
    )


def _planned_sessions(
    repository: SqlTrainingSessionRepository,
    athlete_profile_id: UUID,
    day: date,
) -> list[TrainingSession]:
    return [
        session
        for session in repository.list_sessions_between(athlete_profile_id, day, day)
        if session.status == "planned"
        and session.activity_id is None
        and session.type != "rest"
    ]


def _situation(reason: str) -> str:
    """Raison sans la zone de douleur : la préciser ne rouvre pas la décision."""

    return reason.split("Localisation déclarée", 1)[0].strip()


@router.post(
    "",
    response_model=DailyCheckInStateResponse,
    status_code=status.HTTP_201_CREATED,
)
def save_daily_checkin(
    payload: DailyCheckInPayload,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    checkin_repository: DailyCheckInRepository = Depends(
        get_daily_checkin_repository
    ),
    adaptation_repository: DailyAdaptationRepository = Depends(
        get_daily_adaptation_repository
    ),
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
) -> DailyCheckInStateResponse:
    """Crée ou actualise le check-in du jour."""

    try:
        checkin = AthleteDailyCheckIn(
            date=date.today(),
            energy_rating=(
                payload.energy_rating
            ),
            pain_wellness_rating=(
                payload.pain_wellness_rating
            ),
            illness=payload.illness,
            unavailable=(
                payload.unavailable
            ),
            pain_locations=tuple(
                PainLocation(
                    area=location.area,
                    side=location.side,
                )
                for location
                in payload.pain_locations
            ),
            note=payload.note,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    saved = checkin_repository.save(
        athlete_profile_id,
        checkin,
    )

    if saved.id is None:
        raise RuntimeError(
            "Le repository n'a pas attribué "
            "d'identifiant au check-in."
        )

    assessment = assess_daily_checkin(
        saved
    )

    generated_proposal = (
        build_daily_adaptation_proposal(
            checkin_id=saved.id,
            assessment=assessment,
        )
    )

    existing_proposal = (
        adaptation_repository
        .get_for_checkin(
            athlete_profile_id,
            saved.id,
        )
    )

    if (
        generated_proposal is not None
        and existing_proposal is None
    ):
        proposal = (
            adaptation_repository.save(
                athlete_profile_id,
                generated_proposal,
            )
        )

    elif (
        generated_proposal is not None
        and existing_proposal is not None
        # L'état a changé depuis la décision : la question se repose.
        and (
            existing_proposal.awaiting_athlete_decision
            or _situation(existing_proposal.reason)
            != _situation(generated_proposal.reason)
        )
    ):
        proposal = (
            adaptation_repository.save(
                athlete_profile_id,
                CoachAdaptationProposal(
                    id=existing_proposal.id,
                    checkin_id=saved.id,
                    reason=generated_proposal.reason,
                    recommendation=(
                        generated_proposal.recommendation
                    ),
                ),
            )
        )

    elif (
        generated_proposal is None
        and existing_proposal is not None
        and existing_proposal.awaiting_athlete_decision
    ):
        adaptation_repository.delete_for_checkin(
            athlete_profile_id,
            saved.id,
        )

        proposal = None

    else:
        proposal = existing_proposal

    return _state_response(
        checkin=saved,
        proposal=proposal,
        planned_sessions=_planned_sessions(
            training_session_repository, athlete_profile_id, saved.date
        ),
    )


class TodaySessionResponse(BaseModel):
    id: UUID
    title: str
    duration_minutes: int
    done: bool


@router.get(
    "/today/sessions",
    response_model=list[TodaySessionResponse],
)
def get_today_sessions(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
) -> list[TodaySessionResponse]:
    """Séances du jour, ressenti noté ou non (à faire et déjà faites)."""

    return [
        TodaySessionResponse(
            id=session.id,
            title=session.title,
            duration_minutes=session.duration_minutes,
            done=session.status == "completed" or session.activity_id is not None,
        )
        for session in training_session_repository.list_sessions_between(
            athlete_profile_id, date.today(), date.today()
        )
        if session.id is not None
        and session.type != "rest"
        and (session.status in {"planned", "completed"})
    ]


@router.get(
    "/today",
    response_model=DailyCheckInStateResponse | None,
)
def get_today_daily_checkin(
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    checkin_repository: DailyCheckInRepository = Depends(
        get_daily_checkin_repository
    ),
    adaptation_repository: DailyAdaptationRepository = Depends(
        get_daily_adaptation_repository
    ),
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
) -> DailyCheckInStateResponse | None:
    """Retourne le dialogue quotidien du jour."""

    checkin = (
        checkin_repository.get_for_date(
            athlete_profile_id,
            date.today(),
        )
    )

    if checkin is None:
        return None

    if checkin.id is None:
        raise RuntimeError(
            "Le check-in chargé ne possède "
            "pas d'identifiant."
        )

    proposal = (
        adaptation_repository
        .get_for_checkin(
            athlete_profile_id,
            checkin.id,
        )
    )

    return _state_response(
        checkin=checkin,
        proposal=proposal,
        planned_sessions=_planned_sessions(
            training_session_repository, athlete_profile_id, checkin.date
        ),
    )


class DailyCheckInHistoryDay(BaseModel):
    day: date
    energy_rating: int | None = None
    pain_wellness_rating: int | None = None
    illness: bool = False
    unavailable: bool = False


@router.get(
    "/history",
    response_model=list[DailyCheckInHistoryDay],
)
def get_daily_checkin_history(
    days: int = Query(default=7, ge=1, le=31),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    checkin_repository: DailyCheckInRepository = Depends(
        get_daily_checkin_repository
    ),
) -> list[DailyCheckInHistoryDay]:
    """Ressenti des derniers jours (du plus ancien à aujourd'hui), vide si non renseigné."""

    today = date.today()
    checkins = checkin_repository.list_between(athlete_profile_id, today - timedelta(days=days - 1), today)
    history: list[DailyCheckInHistoryDay] = []
    for offset in range(days - 1, -1, -1):
        day = today - timedelta(days=offset)
        checkin = checkins.get(day)
        if checkin is None:
            history.append(DailyCheckInHistoryDay(day=day))
            continue
        history.append(
            DailyCheckInHistoryDay(
                day=day,
                energy_rating=checkin.energy_rating,
                pain_wellness_rating=checkin.pain_wellness_rating,
                illness=checkin.illness,
                unavailable=checkin.unavailable,
            )
        )
    return history


def _change_adaptation_decision(
    *,
    checkin_id: UUID,
    athlete_profile_id: UUID,
    adaptation_repository: (
        DailyAdaptationRepository
    ),
    accept: bool,
) -> AdaptationProposalResponse:
    proposal = (
        adaptation_repository
        .get_for_checkin(
            athlete_profile_id,
            checkin_id,
        )
    )

    if proposal is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "Aucune proposition d'adaptation "
                "pour ce check-in."
            ),
        )

    updated = (
        proposal.accept()
        if accept
        else proposal.decline()
    )

    saved = adaptation_repository.save(
        athlete_profile_id,
        updated,
    )

    return _adaptation_response(
        saved
    )


@router.post(
    "/{checkin_id}/adaptation/decline",
    response_model=AdaptationProposalResponse,
)
def decline_daily_adaptation(
    checkin_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    adaptation_repository: DailyAdaptationRepository = Depends(
        get_daily_adaptation_repository
    ),
) -> AdaptationProposalResponse:
    """Refuse l'adaptation et conserve la séance actuelle."""

    return _change_adaptation_decision(
        checkin_id=checkin_id,
        athlete_profile_id=(
            athlete_profile_id
        ),
        adaptation_repository=(
            adaptation_repository
        ),
        accept=False,
    )
