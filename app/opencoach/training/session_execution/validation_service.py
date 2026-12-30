"""Validation explicite d'une séance réalisée."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date
from uuid import UUID

from opencoach.database.repositories.activity import (
    ActivityRepository,
)
from opencoach.database.repositories.activity_detail import (
    ActivityDetailRepository,
)
from opencoach.database.repositories.training_session import (
    TrainingSessionRepository,
)
from opencoach.planning.sessions.prescription.integrity import (
    TrainingSessionPrescriptionIntegrityError,
    validate_training_session_prescription,
)
from opencoach.models import Activity, ActivityDetail, TrainingSession
from opencoach.training.load_scale import athlete_load_scale
from opencoach.training.session_execution.models import SessionExecutionAssessment
from opencoach.training.session_execution.analyzer import (
    analyze_session_execution,
)
from opencoach.training.session_execution.persisted_analysis import (
    PersistedSessionExecutionAnalysis,
)
from opencoach.training.session_execution.validation_writer import (
    TrainingSessionValidationWriter,
)


class TrainingSessionValidationError(RuntimeError):
    """Erreur métier lors de la validation d'une séance."""


class TrainingSessionNotFoundError(
    TrainingSessionValidationError
):
    pass


class TrainingSessionActivityNotFoundError(
    TrainingSessionValidationError
):
    pass


class TrainingSessionFutureValidationError(
    TrainingSessionValidationError
):
    """Une séance future ne peut pas être déclarée réalisée."""


class TrainingSessionAlreadyValidatedError(
    TrainingSessionValidationError
):
    pass


class TrainingSessionMissingActivityDetailError(
    TrainingSessionValidationError
):
    pass


class TrainingSessionInvalidPrescriptionError(
    TrainingSessionValidationError
):
    pass


@dataclass(frozen=True, slots=True)
class TrainingSessionValidationResult:
    session: object
    analysis: PersistedSessionExecutionAnalysis


@dataclass(frozen=True, slots=True)
class TrainingSessionReviewResult:
    """Résultat en lecture seule du débriefing prévu / réalisé."""

    status: str
    session: TrainingSession | None = None
    activity: Activity | None = None
    detail: ActivityDetail | None = None
    assessment: SessionExecutionAssessment | None = None
    message: str | None = None
    interpretation_rules: tuple[str, ...] = ()



DebriefBuilder = Callable[
    [TrainingSession, Activity, ActivityDetail | None, SessionExecutionAssessment],
    SessionExecutionAssessment,
]


@dataclass(slots=True)
class ValidateTrainingSessionService:
    """Valide l'association choisie explicitement par l'athlète."""

    training_session_repository: TrainingSessionRepository
    activity_repository: ActivityRepository
    activity_detail_repository: ActivityDetailRepository
    validation_writer: TrainingSessionValidationWriter | None = None
    # Contexte, comparaison et suite (``services/session_debrief.py``).
    debrief_builder: DebriefBuilder | None = None

    def review(
        self,
        *,
        athlete_profile_id: UUID,
        training_session_id: UUID,
    ) -> TrainingSessionReviewResult:
        """Analyse une séance associée sans modifier ni valider les données."""
        session = self.training_session_repository.get_session(
            athlete_profile_id,
            training_session_id,
        )
        if session is None:
            return TrainingSessionReviewResult(
                status="not_found",
                message="Séance introuvable dans le planning de cet athlète.",
            )

        if session.activity_id is None:
            return TrainingSessionReviewResult(
                status="activity_not_linked",
                session=session,
                message=(
                    "Aucune activité n'est associée à cette séance. "
                    "Ne pas supposer qu'elle n'a pas été réalisée : demander "
                    "à l'utilisateur de confirmer ou d'associer l'activité."
                ),
            )

        activity = self.activity_repository.get_activity(
            athlete_profile_id,
            session.activity_id,
        )
        if activity is None:
            return TrainingSessionReviewResult(
                status="linked_activity_unavailable",
                session=session,
                message=(
                    "La séance référence une activité qui n'est pas accessible "
                    "dans les données de cet athlète."
                ),
            )

        detail = self.activity_detail_repository.get_activity_detail(
            athlete_profile_id,
            activity.id,
        )
        assessment = analyze_session_execution(
            session,
            activity,
            detail,
            load_scale=athlete_load_scale(
                self.activity_repository,
                athlete_profile_id,
                session.date,
                self.training_session_repository,
            ),
        )
        return TrainingSessionReviewResult(
            status="ok",
            session=session,
            activity=activity,
            detail=detail,
            assessment=assessment,
            interpretation_rules=(
                "Les statuts et écarts sont calculés par le moteur Python d'exécution.",
                "Ne pas recalculer les métriques ni transformer une donnée insuffisante en échec.",
                "Une analyse sans détail d'activité reste partielle si les métriques nécessitent des laps ou des streams.",
            ),
        )

    def execute(
        self,
        *,
        athlete_profile_id: UUID,
        training_session_id: UUID,
        activity_id: UUID,
    ) -> TrainingSessionValidationResult:
        """Associe, analyse et valide une séance choisie par l'athlète."""

        session = (
            self.training_session_repository
            .get_session(
                athlete_profile_id,
                training_session_id,
            )
        )

        if session is None:
            raise TrainingSessionNotFoundError(
                "Séance introuvable."
            )

        if session.date > date.today():
            raise TrainingSessionFutureValidationError(
                "Une séance future ne peut pas être "
                "validée comme réalisée."
            )

        if session.date > date.today():
            raise TrainingSessionFutureValidationError(
                "Une séance future ne peut pas "
                "être validée comme réalisée."
            )

        # Une séance marquée faite sans sortie (renfo guidé, séance à la carte) peut
        # recevoir ensuite la sortie de la montre, choisie par l'athlète.
        if session.activity_id is not None:
            raise TrainingSessionAlreadyValidatedError(
                "Cette séance possède déjà une activité validée."
            )

        activity = (
            self.activity_repository
            .get_activity(
                athlete_profile_id,
                activity_id,
            )
        )

        if activity is None:
            raise TrainingSessionActivityNotFoundError(
                "Activité introuvable."
            )

        if activity.id is None:
            raise TrainingSessionActivityNotFoundError(
                "L'activité doit être persistée."
            )

        try:
            validate_training_session_prescription(
                session
            )
        except TrainingSessionPrescriptionIntegrityError as exc:
            raise TrainingSessionInvalidPrescriptionError(
                "La séance ne possède pas une "
                "prescription exploitable."
            ) from exc

        detail = (
            self.activity_detail_repository
            .get_activity_detail(
                athlete_profile_id,
                activity.id,
            )
        )

        # Les activités COROS n'ont pas de détail (tours, flux) : la
        # validation reste possible, l'analyse est alors partielle
        # (durée, distance, D+, charge, FC moyenne).

        # Important :
        # l'analyse est réalisée AVANT toute modification de la séance.
        assessment = analyze_session_execution(
            session,
            activity,
            detail,
            load_scale=athlete_load_scale(
                self.activity_repository,
                athlete_profile_id,
                session.date,
                self.training_session_repository,
            ),
        )

        if self.debrief_builder is not None:
            assessment = self.debrief_builder(
                session,
                activity,
                detail,
                assessment,
            )

        validated_session = replace(
            session,
            activity_id=activity.id,
            status="completed",
        )

        if self.validation_writer is None:
            raise TrainingSessionValidationError(
                "La validation avec persistance n'est pas configurée."
            )

        (
            persisted_session,
            persisted_analysis,
        ) = self.validation_writer.persist(
            athlete_profile_id=(
                athlete_profile_id
            ),
            session=validated_session,
            assessment=assessment,
        )

        return TrainingSessionValidationResult(
            session=persisted_session,
            analysis=persisted_analysis,
        )
