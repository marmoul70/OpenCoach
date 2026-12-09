"""API du check-in quotidien de l'athlète.

Cette API expose l'état subjectif quotidien de l'athlète et
les propositions d'adaptation du coach.

Une proposition acceptée autorise une adaptation ultérieure,
mais cet endpoint ne modifie pas encore directement une séance.
"""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from fastapi import (
    APIRouter,
    Body,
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
from opencoach.api.profile import (
    get_profile_service,
)
from opencoach.coaching.daily_adaptation import (
    CoachAdaptationProposal,
)
from opencoach.coaching.daily_adaptation_application import (
    ApplyAcceptedDailyAdaptationService,
    DailyAdaptationApplicationError,
    DailyAdaptationSessionAmbiguousError,
    DailyAdaptationSessionNotFoundError,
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
from opencoach.coaching.daily_session_adaptation import (
    adapt_daily_training_session,
)
from opencoach.coaching.daily_session_rescheduling_service import (
    DailySessionReschedulingService,
)
from opencoach.coaching.daily_session_rescheduling_application import (
    DailySessionReschedulingApplicationError,
    DailySessionReschedulingApplicationService,
    DailySessionReschedulingInvalidSourceError,
    DailySessionReschedulingSourceNotFoundError,
    DailySessionReschedulingUnavailableError,
)
from opencoach.coaching.daily_session_replanning import (
    DailyReplanningAction,
    DailySessionReplanningOption,
)
from opencoach.coaching.daily_session_replanning_service import (
    DailySessionReplanningService,
)
from opencoach.coaching.daily_session_replanning_application import (
    DailySessionReplanningApplicationError,
    DailySessionReplanningApplicationService,
    DailySessionReplanningInvalidSourceError,
    DailySessionReplanningOptionUnavailableError,
    DailySessionReplanningSourceNotFoundError,
)
from opencoach.coaching.daily_week_replanning import (
    coordinate_daily_week_replanning,
)
from opencoach.coaching.daily_adaptation_service import (
    build_daily_adaptation_proposal,
)
from opencoach.services import (
    ProfileService,
)
from opencoach.planning.physiology.snapshot_service import (
    PhysiologicalCalibrationSnapshotService,
)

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
    get_daily_session_replanning_application_service,
    get_daily_session_replanning_service,
    get_daily_session_rescheduling_application_service,
    get_daily_session_rescheduling_service,
    get_physiological_snapshot_service,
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


class DailyAdaptationAcceptPayload(BaseModel):
    """Séance explicitement choisie pour une réduction."""

    source_session_id: UUID | None = None


class DailyReschedulingAcceptPayload(BaseModel):
    """Acceptation explicite du report d'une séance annulée."""

    source_session_id: UUID


class DailyReplanningApplyPayload(BaseModel):
    """Choix explicite d'une option de replanification."""

    source_session_id: UUID

    action: DailyReplanningAction

    target_date: date | None = None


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


class DailyCheckInStateResponse(BaseModel):
    """État complet du dialogue quotidien."""

    checkin: DailyCheckInResponse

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
) -> DailyCheckInStateResponse:
    return DailyCheckInStateResponse(
        checkin=_checkin_response(
            checkin
        ),
        adaptation=(
            _adaptation_response(
                proposal
            )
            if proposal is not None
            else None
        ),
    )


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
        and existing_proposal.awaiting_athlete_decision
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
                    decision=(
                        existing_proposal.decision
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
    )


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
    history: list[DailyCheckInHistoryDay] = []
    for offset in range(days - 1, -1, -1):
        day = today - timedelta(days=offset)
        checkin = checkin_repository.get_for_date(athlete_profile_id, day)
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


@router.get(
    "/{checkin_id}/adaptation/options",
)
def get_daily_adaptation_options(
    checkin_id: UUID,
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
):
    """Prévisualise la réduction de chaque séance planifiée du jour."""

    checkin = checkin_repository.get_for_date(
        athlete_profile_id,
        date.today(),
    )

    if checkin is None or checkin.id != checkin_id:
        raise HTTPException(status_code=404, detail="Check-in introuvable.")

    proposal = adaptation_repository.get_for_checkin(
        athlete_profile_id,
        checkin_id,
    )
    if proposal is None:
        raise HTTPException(
            status_code=404,
            detail="Aucune proposition d'adaptation pour ce check-in.",
        )

    if checkin.unavailable:
        return {
            "checkin_id": str(checkin_id),
            "options": [],
            "reason": "Indisponibilité totale: utiliser Déplacer ou Annuler.",
        }

    preview_proposal = (
        proposal
        if proposal.adaptation_authorized
        else proposal.accept()
    )

    sessions = training_session_repository.list_sessions_between(
        athlete_profile_id,
        checkin.date,
        checkin.date,
    )

    options = []
    for session in sessions:
        if (
            session.status != "planned"
            or session.activity_id is not None
            or session.type == "rest"
        ):
            continue

        result = adapt_daily_training_session(
            session=session,
            checkin=checkin,
            proposal=(preview_proposal).accept(),
        )

        options.append({
            "source_session": _replanning_session_response(result.original),
            "adapted_session": _replanning_session_response(result.adapted),
            "changed": result.changed,
            "reasons": list(result.reasons),
        })

    return {
        "checkin_id": str(checkin_id),
        "options": options,
        "reason": None,
    }


@router.post(
    "/{checkin_id}/adaptation/accept",
)
def accept_daily_adaptation(
    checkin_id: UUID,
    payload: DailyAdaptationAcceptPayload | None = Body(default=None),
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
    profile_service: ProfileService = Depends(
        get_profile_service
    ),
    physiology_service: PhysiologicalCalibrationSnapshotService = Depends(
        get_physiological_snapshot_service
    ),
    rescheduling_service: DailySessionReschedulingService = Depends(
        get_daily_session_rescheduling_service
    ),
):
    """Accepte et applique l'adaptation de la séance du jour."""

    checkin = checkin_repository.get_for_date(
        athlete_profile_id,
        date.today(),
    )

    if (
        checkin is None
        or checkin.id != checkin_id
    ):
        raise HTTPException(
            status_code=404,
            detail="Check-in introuvable.",
        )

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

    # --------------------------------------------------------
    # Idempotence
    # --------------------------------------------------------

    if proposal.adaptation_authorized:
        return {
            "proposal": _adaptation_response(
                proposal
            ),
            "session_adapted": False,
            "already_accepted": True,
            "adapted_session": None,
            "reasons": [],
            "rescheduling_proposal": None,
        }

    if not proposal.awaiting_athlete_decision:
        raise HTTPException(
            status_code=409,
            detail=(
                "Cette proposition a déjà été refusée."
            ),
        )

    accepted = proposal.accept()

    # --------------------------------------------------------
    # Indisponibilité totale
    # --------------------------------------------------------
    #
    # Une indisponibilité concerne la journée entière.
    # Il peut donc y avoir plusieurs séances planifiées.
    #
    # On ne passe pas par ApplyAcceptedDailyAdaptationService,
    # qui est volontairement conçu pour adapter une séance unique.
    #
    # Toutes les séances planifiées du jour, sans activité liée,
    # deviennent "skipped". Le nouveau moteur de replanification
    # multi-séances décidera ensuite quoi proposer pour chacune.
    #
    if checkin.unavailable:
        sessions_today = (
            training_session_repository
            .list_sessions_between(
                athlete_profile_id,
                checkin.date,
                checkin.date,
            )
        )

        sessions_to_skip = tuple(
            session
            for session in sessions_today
            if (
                session.status == "planned"
                and session.activity_id is None
            )
        )

        if not sessions_to_skip:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Aucune séance planifiée "
                    "à annuler aujourd'hui."
                ),
            )

        skipped_sessions = []

        for session in sessions_to_skip:
            if session.id is None:
                continue

            skipped_sessions.append(
                training_session_repository
                .update_status(
                    athlete_profile_id,
                    session.id,
                    "skipped",
                )
            )

        saved_proposal = (
            adaptation_repository.save(
                athlete_profile_id,
                accepted,
            )
        )

        adapted_session = None
        rescheduling_proposal = None

        if len(skipped_sessions) == 1:
            session = skipped_sessions[0]

            adapted_session = {
                "id": (
                    str(session.id)
                    if session.id is not None
                    else None
                ),
                "date": session.date.isoformat(),
                "type": session.type,
                "sport_type": session.sport_type,
                "title": session.title,
                "description": session.description,
                "duration_minutes": (
                    session.duration_minutes
                ),
                "distance_km": (
                    session.distance_km
                ),
                "elevation_gain_m": (
                    session.elevation_gain_m
                ),
                "intensity": session.intensity,
                "heart_rate_zone": (
                    session.heart_rate_zone
                ),
                "status": session.status,
                "activity_id": (
                    str(session.activity_id)
                    if session.activity_id is not None
                    else None
                ),
            }

            athlete = (
                profile_service.get_profile()
            )

            rescheduling = (
                rescheduling_service.propose(
                    athlete_profile_id=(
                        athlete_profile_id
                    ),
                    athlete=athlete,
                    session=session,
                )
            )

            if rescheduling is not None:
                rescheduling_proposal = {
                    "suggested_date": (
                        rescheduling
                        .suggested_date
                        .isoformat()
                    ),
                    "requires_confirmation": (
                        rescheduling
                        .requires_confirmation
                    ),
                    "reasons": list(
                        rescheduling.reasons
                    ),
                }

        return {
            "proposal": _adaptation_response(
                saved_proposal
            ),
            "session_adapted": bool(
                skipped_sessions
            ),
            "already_accepted": False,
            "adapted_session": adapted_session,
            "reasons": [
                (
                    f"{len(skipped_sessions)} séance(s) "
                    "annulée(s) pour aujourd'hui."
                ),
            ],
            "rescheduling_proposal": (
                rescheduling_proposal
            ),
        }

    # --------------------------------------------------------
    # Adaptation classique : une séance ciblée
    # --------------------------------------------------------

    service = (
        ApplyAcceptedDailyAdaptationService(
            training_session_repository=(
                training_session_repository
            ),
            profile_service=(
                profile_service
            ),
            physiology_service=(
                physiology_service
            ),
        )
    )

    try:
        result = service.execute(
            athlete_profile_id=(
                athlete_profile_id
            ),
            checkin=checkin,
            proposal=accepted,
            source_session_id=(
                payload.source_session_id
                if payload is not None
                else None
            ),
        )

    except DailyAdaptationSessionNotFoundError as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    except DailyAdaptationSessionAmbiguousError as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    except DailyAdaptationApplicationError as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    saved_proposal = (
        adaptation_repository.save(
            athlete_profile_id,
            accepted,
        )
    )

    adapted_session = None
    rescheduling_proposal = None

    if (
        result.changed
        and result.adapted.status == "skipped"
    ):
        athlete = (
            profile_service.get_profile()
        )

        rescheduling = (
            rescheduling_service.propose(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                athlete=athlete,
                session=result.adapted,
            )
        )

        if rescheduling is not None:
            rescheduling_proposal = {
                "suggested_date": (
                    rescheduling
                    .suggested_date
                    .isoformat()
                ),
                "requires_confirmation": (
                    rescheduling
                    .requires_confirmation
                ),
                "reasons": list(
                    rescheduling.reasons
                ),
            }

    if result.changed:
        adapted_session = {
            "id": (
                str(result.adapted.id)
                if result.adapted.id is not None
                else None
            ),
            "date": (
                result.adapted.date.isoformat()
            ),
            "type": (
                result.adapted.type
            ),
            "sport_type": (
                result.adapted.sport_type
            ),
            "title": (
                result.adapted.title
            ),
            "description": (
                result.adapted.description
            ),
            "duration_minutes": (
                result.adapted.duration_minutes
            ),
            "intensity": (
                result.adapted.intensity
            ),
            "heart_rate_zone": (
                result.adapted.heart_rate_zone
            ),
            "status": (
                result.adapted.status
            ),
        }

    return {
        "proposal": _adaptation_response(
            saved_proposal
        ),
        "session_adapted": (
            result.changed
        ),
        "already_accepted": False,
        "adapted_session": (
            adapted_session
        ),
        "reasons": list(
            result.reasons
        ),
        "rescheduling_proposal": (
            rescheduling_proposal
        ),
    }



def _replanning_session_response(
    session,
):
    """Sérialise une séance proposée par le moteur."""

    if session is None:
        return None

    return {
        "id": (
            str(session.id)
            if session.id is not None
            else None
        ),
        "date": session.date.isoformat(),
        "type": session.type,
        "sport_type": session.sport_type,
        "title": session.title,
        "description": session.description,
        "duration_minutes": (
            session.duration_minutes
        ),
        "distance_km": session.distance_km,
        "elevation_gain_m": (
            session.elevation_gain_m
        ),
        "intensity": session.intensity,
        "heart_rate_zone": (
            session.heart_rate_zone
        ),
        "status": session.status,
    }


def _replanning_option_response(
    option: DailySessionReplanningOption,
):
    """Sérialise une option de replanification."""

    return {
        "action": option.action.value,
        "target_date": (
            option.target_date.isoformat()
            if option.target_date is not None
            else None
        ),
        "risk": option.risk.value,
        "recommended": (
            option.recommended
        ),
        "requires_confirmation": (
            option.requires_confirmation
        ),
        "reasons": list(
            option.reasons
        ),
        "session": (
            _replanning_session_response(
                option.session
            )
        ),
    }


@router.post(
    "/{checkin_id}/rescheduling/accept",
)
def accept_daily_rescheduling(
    checkin_id: UUID,
    payload: DailyReschedulingAcceptPayload = Body(
        ...
    ),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    checkin_repository: DailyCheckInRepository = Depends(
        get_daily_checkin_repository
    ),
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
    profile_service: ProfileService = Depends(
        get_profile_service
    ),
    application_service: DailySessionReschedulingApplicationService = Depends(
        get_daily_session_rescheduling_application_service
    ),
):
    """Accepte explicitement le report proposé par le coach."""

    checkin = checkin_repository.get_for_date(
        athlete_profile_id,
        date.today(),
    )

    if (
        checkin is None
        or checkin.id != checkin_id
    ):
        raise HTTPException(
            status_code=404,
            detail="Check-in introuvable.",
        )

    source = (
        training_session_repository
        .get_session(
            athlete_profile_id,
            payload.source_session_id,
        )
    )

    if (
        source is None
        or source.date != checkin.date
    ):
        raise HTTPException(
            status_code=404,
            detail=(
                "Séance annulée associée "
                "au check-in introuvable."
            ),
        )

    athlete = (
        profile_service.get_profile()
    )

    try:
        result = application_service.apply(
            athlete_profile_id=(
                athlete_profile_id
            ),
            athlete=athlete,
            source_session_id=(
                payload.source_session_id
            ),
        )

    except DailySessionReschedulingSourceNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except (
        DailySessionReschedulingInvalidSourceError,
        DailySessionReschedulingUnavailableError,
        DailySessionReschedulingApplicationError,
    ) as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    session = (
        result.rescheduled_session
    )

    return {
        "created": result.created,
        "already_rescheduled": (
            not result.created
        ),
        "source_session_id": (
            str(
                result.source_session.id
            )
            if result.source_session.id
            is not None
            else None
        ),
        "rescheduled_session": {
            "id": (
                str(session.id)
                if session.id is not None
                else None
            ),
            "date": (
                session.date.isoformat()
            ),
            "type": session.type,
            "sport_type": (
                session.sport_type
            ),
            "title": session.title,
            "description": (
                session.description
            ),
            "duration_minutes": (
                session.duration_minutes
            ),
            "distance_km": (
                session.distance_km
            ),
            "elevation_gain_m": (
                session.elevation_gain_m
            ),
            "intensity": (
                session.intensity
            ),
            "heart_rate_zone": (
                session.heart_rate_zone
            ),
            "status": session.status,
            "planning_key": (
                session.planning_key
            ),
        },
    }


@router.get(
    "/{checkin_id}/replanning",
)
def get_daily_replanning_options(
    checkin_id: UUID,
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    checkin_repository: DailyCheckInRepository = Depends(
        get_daily_checkin_repository
    ),
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
    profile_service: ProfileService = Depends(
        get_profile_service
    ),
    replanning_service: DailySessionReplanningService = Depends(
        get_daily_session_replanning_service
    ),
):
    """Retourne les choix coordonnés de replanification du jour."""

    checkin = (
        checkin_repository
        .get_for_date(
            athlete_profile_id,
            date.today(),
        )
    )

    if (
        checkin is None
        or checkin.id != checkin_id
    ):
        raise HTTPException(
            status_code=404,
            detail="Check-in introuvable.",
        )

    sessions = (
        training_session_repository
        .list_sessions_between(
            athlete_profile_id,
            checkin.date,
            checkin.date,
        )
    )

    skipped_sessions = tuple(
        session
        for session in sessions
        if (
            session.status == "skipped"
            and session.activity_id is None
        )
    )

    athlete = (
        profile_service.get_profile()
    )

    individual_proposals = []

    for session in skipped_sessions:
        proposal = (
            replanning_service.propose(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                athlete=athlete,
                session=session,
            )
        )

        if proposal is not None:
            individual_proposals.append(
                proposal
            )

    coordinated = (
        coordinate_daily_week_replanning(
            proposals=tuple(
                individual_proposals
            ),
        )
    )

    coordinated_by_source_id = {
        (
            decision
            .proposal
            .original_session
            .id
        ): decision
        for decision in coordinated.decisions
    }

    proposals_response = []

    for proposal in individual_proposals:
        source_id = (
            proposal.original_session.id
        )

        decision = (
            coordinated_by_source_id.get(
                source_id
            )
        )

        if decision is None:
            continue

        globally_recommended = (
            decision.recommended_option
        )

        options_response = []

        for option in proposal.options:
            serialized = (
                _replanning_option_response(
                    option
                )
            )

            # La recommandation exposée au frontend est désormais
            # celle du coordinateur global et non la recommandation
            # individuelle de la séance.
            serialized[
                "recommended"
            ] = (
                option.action
                is globally_recommended.action
                and option.target_date
                == globally_recommended.target_date
            )

            serialized[
                "globally_recommended"
            ] = (
                serialized[
                    "recommended"
                ]
            )

            options_response.append(
                serialized
            )

        proposals_response.append(
            {
                "source_session": (
                    _replanning_session_response(
                        proposal.original_session
                    )
                ),
                "recommended_action": (
                    globally_recommended
                    .action
                    .value
                ),
                "recommended_target_date": (
                    globally_recommended
                    .target_date
                    .isoformat()
                    if (
                        globally_recommended
                        .target_date
                        is not None
                    )
                    else None
                ),
                "options": (
                    options_response
                ),
            }
        )

    return {
        "checkin_id": str(
            checkin_id
        ),
        "date": (
            checkin.date.isoformat()
        ),
        "coordination_reasons": list(
            coordinated.reasons
        ),
        "proposals": (
            proposals_response
        ),
    }


@router.post(
    "/{checkin_id}/replanning/apply",
)
def apply_daily_replanning_option(
    checkin_id: UUID,
    payload: DailyReplanningApplyPayload = Body(
        ...
    ),
    athlete_profile_id: UUID = Depends(
        get_current_athlete_profile_id
    ),
    checkin_repository: DailyCheckInRepository = Depends(
        get_daily_checkin_repository
    ),
    training_session_repository: SqlTrainingSessionRepository = Depends(
        get_training_session_repository
    ),
    profile_service: ProfileService = Depends(
        get_profile_service
    ),
    application_service: DailySessionReplanningApplicationService = Depends(
        get_daily_session_replanning_application_service
    ),
):
    """Applique le choix explicite de l'athlète."""

    checkin = (
        checkin_repository
        .get_for_date(
            athlete_profile_id,
            date.today(),
        )
    )

    if (
        checkin is None
        or checkin.id != checkin_id
    ):
        raise HTTPException(
            status_code=404,
            detail="Check-in introuvable.",
        )

    source = (
        training_session_repository
        .get_session(
            athlete_profile_id,
            payload.source_session_id,
        )
    )

    if (
        source is None
        or source.date != checkin.date
    ):
        raise HTTPException(
            status_code=404,
            detail=(
                "Séance annulée associée "
                "au check-in introuvable."
            ),
        )

    athlete = (
        profile_service.get_profile()
    )

    try:
        result = (
            application_service.apply(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                athlete=athlete,
                source_session_id=(
                    payload.source_session_id
                ),
                action=payload.action,
                target_date=(
                    payload.target_date
                ),
            )
        )

    except (
        DailySessionReplanningSourceNotFoundError
    ) as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except (
        DailySessionReplanningInvalidSourceError,
        DailySessionReplanningOptionUnavailableError,
        DailySessionReplanningApplicationError,
    ) as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        ) from exc

    return {
        "source_session_id": (
            str(
                result.source_session.id
            )
            if result.source_session.id
            is not None
            else None
        ),
        "action": (
            result.action.value
        ),
        "created": result.created,
        "cancelled": (
            result.cancelled
        ),
        "already_applied": (
            not result.created
            and not result.cancelled
        ),
        "applied_session": (
            _replanning_session_response(
                result.applied_session
            )
        ),
    }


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
