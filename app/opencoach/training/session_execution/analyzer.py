"""Orchestration du comparateur prévu / réalisé."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import fields

from opencoach.models import (
    Activity,
    ActivityDetail,
    TrainingSession,
)

from .goal_analysis import (
    GoalComplianceStatus,
    evaluate_session_goal,
)
from .intensity import assess_session_intensity
from .load import assess_session_load
from .metric import NumericMetricAssessment
from .models import (
    SessionExecutionAssessment,
    SessionExecutionIntensityAssessment,
    SessionExecutionLoadAssessment,
    SessionExecutionStructureAssessment,
    SessionExecutionVolumeAssessment,
)
from .status import AssessmentStatus
from .structure import assess_session_structure
from .thresholds import (
    DEFAULT_VOLUME_THRESHOLDS,
    VolumeAssessmentThresholds,
)
from .volume import assess_session_volume


def analyze_session_execution(
    session: TrainingSession,
    activity: Activity | None,
    activity_detail: ActivityDetail | None = None,
    *,
    volume_thresholds: VolumeAssessmentThresholds = (
        DEFAULT_VOLUME_THRESHOLDS
    ),
    load_scale: float = 1.0,
) -> SessionExecutionAssessment:
    """Évalue l'exécution complète d'une séance.

    Le matching activité / séance doit avoir été résolu avant
    cet appel. Ce moteur ne recherche jamais lui-même l'activité
    correspondant à une séance.
    """

    if session.id is None:
        raise ValueError(
            "Une séance persistée avec un identifiant "
            "est requise pour l'analyse d'exécution."
        )

    # FC douteuse (capteur décroché, cadence lue à la place du cœur…) : jugée absente, la séance l'est à l'allure.
    from opencoach.training.heart_rate_quality import without_unreliable_heart_rate

    activity, activity_detail, _ = without_unreliable_heart_rate(activity, activity_detail)

    volume = assess_session_volume(
        session,
        activity,
        thresholds=volume_thresholds,
    )

    intensity = assess_session_intensity(
        session,
        activity,
        activity_detail,
    )

    load = assess_session_load(
        session,
        activity,
        load_scale=load_scale,
    )

    structure = assess_session_structure(
        session,
        activity_detail,
    )

    technical_status = _resolve_overall_status(
        session=session,
        activity=activity,
        volume=volume,
        intensity=intensity,
        load=load,
        structure=structure,
    )

    goal_analysis = evaluate_session_goal(
        session=session,
        activity=activity,
        activity_detail=activity_detail,
        volume=volume,
        intensity=intensity,
        load=load,
        structure=structure,
    )

    overall_status = _goal_status_to_assessment_status(
        goal_analysis.overall_status
    )

    # L'absence réelle d'activité pour une séance planifiée
    # est une non-conformité d'exécution.
    #
    # Cette règle appartient à l'orchestrateur, qui connaît
    # l'existence de l'activité, et non à evaluate_session_goal(),
    # qui doit pouvoir interpréter des assessments isolément.
    if (
        activity is None
        and session.type != "rest"
    ):
        overall_status = (
            AssessmentStatus.NON_COMPLIANT
        )

    observations = _build_observations(
        session=session,
        activity=activity,
        overall_status=overall_status,
    )

    return SessionExecutionAssessment(
        session_id=session.id,
        activity_id=(
            activity.id
            if activity is not None
            else None
        ),
        overall_status=overall_status,
        volume=volume,
        intensity=intensity,
        load=load,
        structure=structure,
        observations=observations,
        technical_status=technical_status,
        goal_analysis=goal_analysis,
    )



def _goal_status_to_assessment_status(
    status: GoalComplianceStatus,
) -> AssessmentStatus:
    """Projette le verdict coach dans le statut global existant."""

    if status is GoalComplianceStatus.OK:
        return AssessmentStatus.COMPLIANT

    if status is GoalComplianceStatus.ATTENTION:
        return AssessmentStatus.PARTIAL

    if status is GoalComplianceStatus.NON_COMPLIANT:
        return AssessmentStatus.NON_COMPLIANT

    return AssessmentStatus.NOT_APPLICABLE


def _resolve_overall_status(
    *,
    session: TrainingSession,
    activity: Activity | None,
    volume: SessionExecutionVolumeAssessment,
    intensity: SessionExecutionIntensityAssessment,
    load: SessionExecutionLoadAssessment,
    structure: SessionExecutionStructureAssessment,
) -> AssessmentStatus:
    """Calcule le statut global sans score opaque."""

    if session.type == "rest":
        if activity is None:
            return AssessmentStatus.COMPLIANT

    elif activity is None:
        return AssessmentStatus.NON_COMPLIANT

    statuses = tuple(
        _iter_metric_statuses(
            volume=volume,
            intensity=intensity,
            load=load,
            structure=structure,
        )
    )

    if AssessmentStatus.NON_COMPLIANT in statuses:
        return AssessmentStatus.NON_COMPLIANT

    if AssessmentStatus.PARTIAL in statuses:
        return AssessmentStatus.PARTIAL

    if AssessmentStatus.COMPLIANT in statuses:
        return AssessmentStatus.COMPLIANT

    if (
        AssessmentStatus.INSUFFICIENT_DATA
        in statuses
    ):
        return AssessmentStatus.INSUFFICIENT_DATA

    return AssessmentStatus.NOT_APPLICABLE


def _iter_metric_statuses(
    *,
    volume: SessionExecutionVolumeAssessment,
    intensity: SessionExecutionIntensityAssessment,
    load: SessionExecutionLoadAssessment,
    structure: SessionExecutionStructureAssessment,
) -> Iterable[AssessmentStatus]:
    """Retourne les statuts des métriques réellement présentes."""

    sections = (
        volume,
        intensity,
        load,
        structure,
    )

    for section in sections:
        for field in fields(section):
            metric = getattr(
                section,
                field.name,
            )

            if isinstance(
                metric,
                NumericMetricAssessment,
            ):
                yield metric.status


def _build_observations(
    *,
    session: TrainingSession,
    activity: Activity | None,
    overall_status: AssessmentStatus,
) -> tuple[str, ...]:
    """Construit quelques observations déterministes globales."""

    observations: list[str] = []

    if session.type == "rest":
        if activity is None:
            observations.append(
                "Le repos prescrit a été respecté."
            )
        else:
            observations.append(
                "Une activité est associée à une "
                "séance de repos."
            )

    elif activity is None:
        observations.append(
            "Aucune activité n'est associée "
            "à la séance prévue."
        )

    if (
        overall_status
        is AssessmentStatus.COMPLIANT
        and session.type != "rest"
    ):
        observations.append(
            "Les indicateurs disponibles sont "
            "globalement conformes à la prescription."
        )

    elif (
        overall_status
        is AssessmentStatus.PARTIAL
    ):
        observations.append(
            "La séance présente un ou plusieurs "
            "écarts modérés par rapport à la prescription."
        )

    elif (
        overall_status
        is AssessmentStatus.NON_COMPLIANT
        and activity is not None
    ):
        observations.append(
            "Au moins un indicateur présente un écart "
            "important par rapport à la prescription."
        )

    elif (
        overall_status
        is AssessmentStatus.INSUFFICIENT_DATA
    ):
        observations.append(
            "Les données disponibles sont insuffisantes "
            "pour conclure sur l'exécution de la séance."
        )

    return tuple(
        observations
    )
