"""Conseil du jour (`GET /api/coach/today`) : récupération de la montre, briefing et mise en forme de la réponse.

Déplacé de coach.py sans changement de comportement."""

from __future__ import annotations

from opencoach.coaching import (
    CoachDecisionAssessment,
)
from opencoach.coaching.weekly_assessment import (
    CoachWeeklyAssessment,
)
from opencoach.readiness import (
    ReadinessAssessment,
)
from opencoach.schemas.coach import (
    CoachDecisionResponse,
    CoachReadinessResponse,
    CoachReadinessSignalResponse,
    CoachRecentLoadAssessmentResponse,
    CoachRecentLoadResponse,
    CoachRecentLoadSignalResponse,
    CoachSessionDecisionResponse,
    CoachSessionResponse,
    CoachTodayResponse,
    CoachWeeklyAssessmentResponse,
    CoachWeeklyDebriefResponse,
    CoachWeeklyPlanResponse,
)
from opencoach.training.session_execution.readable import rewrite_stored_text


def _coros_recovery(db, athlete_profile_id):
    """Récupération COROS récente, ou ``None`` (absente, ancienne, erreur)."""
    from opencoach.coaching.daily_briefing import BriefingCorosRecovery
    from opencoach.services.device_status import recovery_status

    try:
        recovery = recovery_status(db, athlete_profile_id)
    except Exception:  # noqa: BLE001
        return None
    if (
        not recovery
        or recovery["stale"]
        or not isinstance(recovery["recovery_percent"], (int, float))
    ):
        return None
    return BriefingCorosRecovery(
        percent=round(recovery["recovery_percent"]),
        full_recovery_hours=recovery["full_recovery_hours"],
        source=recovery.get("source") or "COROS",
    )


def _recovery_minimum(db, athlete_profile_id) -> float:
    """Récupération sous laquelle la charge n'est plus encaissée, selon la tolérance de l'athlète."""
    from opencoach.database.models import AthleteProfile
    from opencoach.planning.athlete.level import fatigue_alert

    profile = db.get(AthleteProfile, athlete_profile_id)
    return fatigue_alert(profile.fatigue_tolerance if profile is not None else None).recovery_minimum


def _build_briefing(
    response: CoachTodayResponse,
    checkin,
    coros_recovery=None,
    recovery_minimum: float = 70.0,
) -> tuple[str, ...]:
    from opencoach.coaching.daily_briefing import (
        BriefingCheckIn,
        BriefingSession,
        BriefingSignal,
        build_daily_briefing,
    )

    return build_daily_briefing(
        signals=tuple(
            BriefingSignal(
                metric=signal.metric,
                level=signal.level,
                current=signal.current_value,
                reference=signal.reference_value,
            )
            for signal in response.readiness.signals
        ),
        data_age_days=response.readiness.data_age_days,
        sessions=tuple(
            BriefingSession(
                title=item.session.title,
                type=item.session.type,
                status=item.session.status,
                duration_minutes=item.session.duration_minutes,
                heart_rate_zone=item.session.heart_rate_zone,
                action=item.decision.action,
                reason=item.decision.reason,
            )
            for item in response.session_decisions
            if item.session is not None
        ),
        checkin=(
            BriefingCheckIn(
                energy_rating=checkin.energy_rating,
                pain_rating=checkin.pain_wellness_rating,
                illness=checkin.illness,
            )
            if checkin is not None
            else None
        ),
        coros_recovery=coros_recovery,
        recovery_minimum=recovery_minimum,
    )


def _to_response(
    assessment: CoachDecisionAssessment,
    weekly_assessment: CoachWeeklyAssessment,
    weekly_plan,
    weekly_debrief,
    recovery_payload: dict,
) -> CoachTodayResponse:
    readiness = assessment.readiness.readiness

    readiness_assessment = (
        assessment.readiness
    )

    recent_load = assessment.recent_load

    recent_load_assessment = (
        assessment.recent_load_assessment
    )

    data_warning = _build_data_warning(
        readiness_assessment
    )

    return CoachTodayResponse(
        date=assessment.date,

        session_decisions=[
            CoachSessionDecisionResponse(
                session=(
                    CoachSessionResponse(
                        id=item.session.id,
                        date=item.session.date,
                        type=item.session.type,
                        sport_type=(
                            item.session.sport_type
                        ),
                        title=item.session.title,
                        description=(
                            item.session.description
                        ),
                        duration_minutes=(
                            item.session.duration_minutes
                        ),
                        distance_km=(
                            item.session.distance_km
                        ),
                        elevation_gain_m=(
                            item.session.elevation_gain_m
                        ),
                        intensity=(
                            item.session.intensity
                        ),
                        heart_rate_zone=(
                            item.session.heart_rate_zone
                        ),
                        status=item.session.status,
                    )
                    if item.session is not None
                    else None
                ),
                decision=CoachDecisionResponse(
                    action=item.decision.action,
                    reason=item.decision.reason,
                ),
            )
            for item
            in assessment.session_decisions
        ],

        readiness=CoachReadinessResponse(
            score=readiness.score,
            level=readiness.level,
            warning_count=(
                readiness.warning_count
            ),
            critical_count=(
                readiness.critical_count
            ),
            training_constraints=list(
                readiness.training_constraints
            ),
            signals=[
                CoachReadinessSignalResponse(
                    metric=signal.metric,
                    level=signal.level,
                    reason=signal.reason,
                    current_value=(
                        signal.current_value
                    ),
                    reference_value=(
                        signal.reference_value
                    ),
                    note=signal.note,
                )
                for signal in readiness.signals
            ],
            source_date=(
                readiness_assessment.source_date
            ),
            data_age_days=(
                readiness_assessment.data_age_days
            ),
            data_status=(
                readiness_assessment.data_status
            ),
        ),


        recent_load=(
            CoachRecentLoadResponse(
                analyzed_days=(
                    recent_load.analyzed_days
                ),
                planned_load_total=(
                    recent_load.planned_load_total
                ),
                actual_load_total=(
                    recent_load.actual_load_total
                ),
                load_delta_total=(
                    recent_load.load_delta_total
                ),
                load_ratio=(
                    recent_load.load_ratio
                ),
                above_plan_days=(
                    recent_load.above_plan_days
                ),
                below_plan_days=(
                    recent_load.below_plan_days
                ),
                on_plan_days=(
                    recent_load.on_plan_days
                ),
                broken_rest_days=(
                    recent_load.broken_rest_days
                ),
                respected_rest_days=(
                    recent_load.respected_rest_days
                ),
                has_training_history=(
                    recent_load.has_training_history
                ),
            )
            if recent_load is not None
            else None
        ),

        recent_load_assessment=(
            CoachRecentLoadAssessmentResponse(
                has_warning=(
                    recent_load_assessment.has_warning
                ),
                has_critical=(
                    recent_load_assessment.has_critical
                ),
                has_overload=(
                    recent_load_assessment.has_overload
                ),
                has_broken_rest=(
                    recent_load_assessment.has_broken_rest
                ),
                signals=[
                    CoachRecentLoadSignalResponse(
                        kind=signal.kind,
                        level=signal.level,
                        reason=signal.reason,
                    )
                    for signal
                    in recent_load_assessment.signals
                ],
            )
            if recent_load_assessment is not None
            else None
        ),

        weekly_assessment=(
            CoachWeeklyAssessmentResponse(
                status=weekly_assessment.status,
                target_load=(
                    weekly_assessment.target_load
                ),
                actual_load_to_date=(
                    weekly_assessment.actual_load_to_date
                ),
                remaining_planned_load=(
                    weekly_assessment.remaining_planned_load
                ),
                projected_week_load=(
                    weekly_assessment.projected_week_load
                ),
                projected_gap=(
                    weekly_assessment.projected_gap
                ),
                projected_gap_percent=(
                    weekly_assessment.projected_gap_percent
                ),
                remaining_days=(
                    weekly_assessment.remaining_days
                ),
                remaining_sessions_count=(
                    weekly_assessment.remaining_sessions_count
                ),
                adaptation_opportunity=(
                    weekly_assessment.adaptation_opportunity
                ),
                adaptation_direction=(
                    weekly_assessment.adaptation_direction
                ),
                history_window_days=(
                    weekly_assessment.history_window_days
                ),
                history_confidence=(
                    weekly_assessment.history_confidence
                ),
                history_confidence_level=(
                    weekly_assessment
                    .history_confidence_level
                ),
                headline=(
                    weekly_assessment.headline
                ),
                analysis=rewrite_stored_text(
                    weekly_assessment.analysis
                ),
                instruction=(
                    weekly_assessment.instruction
                ),
            )
        ),

        weekly_debrief=(
            CoachWeeklyDebriefResponse(
                week_start=(
                    weekly_debrief
                    .facts.week_start
                ),
                week_end=(
                    weekly_debrief
                    .facts.week_end
                ),
                verdict=(
                    weekly_debrief
                    .debrief.verdict.value
                ),
                adaptation_direction=(
                    weekly_debrief
                    .debrief
                    .adaptation_direction
                    .value
                ),
                overall_score=(
                    weekly_debrief
                    .debrief.overall_score
                ),
                adherence_score=(
                    weekly_debrief
                    .debrief.adherence_score
                ),
                duration_score=(
                    weekly_debrief
                    .debrief.duration_score
                ),
                load_score=(
                    weekly_debrief
                    .debrief.load_score
                ),
                key_sessions_score=(
                    weekly_debrief
                    .debrief.key_sessions_score
                ),
                intensity_score=(
                    weekly_debrief
                    .debrief.intensity_score
                ),
                completion_ratio=(
                    weekly_debrief
                    .debrief.completion_ratio
                ),
                duration_ratio=(
                    weekly_debrief
                    .debrief.duration_ratio
                ),
                load_ratio=(
                    weekly_debrief
                    .debrief.load_ratio
                ),
                headline=(
                    weekly_debrief
                    .debrief.headline
                ),
                analysis=rewrite_stored_text(
                    weekly_debrief
                    .debrief.analysis
                ),
                strengths=list(
                    weekly_debrief
                    .debrief.strengths
                ),
                warnings=list(
                    weekly_debrief
                    .debrief.warnings
                ),
                planned_sessions=(
                    weekly_debrief
                    .facts.planned_sessions
                ),
                completed_sessions=(
                    weekly_debrief
                    .facts.completed_sessions
                ),
                skipped_sessions=(
                    weekly_debrief
                    .facts.skipped_sessions
                ),
                supplementary_sessions=(
                    weekly_debrief
                    .facts.supplementary_sessions
                ),
                compensated_sessions=(
                    weekly_debrief
                    .facts.compensated_sessions
                ),
                planned_duration_minutes=(
                    weekly_debrief
                    .facts.planned_duration_minutes
                ),
                actual_duration_minutes=(
                    weekly_debrief
                    .facts.actual_duration_minutes
                ),
                planned_load=(
                    weekly_debrief
                    .facts.planned_load
                ),
                actual_load=(
                    weekly_debrief
                    .facts.actual_load
                ),
            )
            if weekly_debrief is not None
            else None
        ),

        weekly_plan=(
            CoachWeeklyPlanResponse(
                week_start=weekly_plan.week_start,
                week_end=weekly_plan.week_end,
                phase=weekly_plan.phase,
                week_type=weekly_plan.week_type,
                phase_week_index=(
                    weekly_plan.phase_week_index
                ),
            )
            if weekly_plan is not None
            else None
        ),

        data_warning=data_warning,
        recovery=recovery_payload,
    )


def _build_data_warning(
    readiness_assessment: ReadinessAssessment,
) -> str | None:
    """Construit un avertissement sur la fraîcheur des données."""

    if readiness_assessment.data_status == "fresh":
        return None

    source_date = (
        readiness_assessment
        .source_date
        .strftime("%d/%m/%Y")
    )

    age_days = (
        readiness_assessment.data_age_days
    )

    if age_days == 1:
        age_label = "1 jour"
    else:
        age_label = f"{age_days} jours"

    return (
        "Les données de récupération du jour "
        "ne sont pas encore disponibles. "
        "La recommandation utilise les dernières "
        "données disponibles "
        f"({source_date}, il y a {age_label}) "
        "ainsi que l'historique d'entraînement "
        "enregistré dans OpenCoach."
    )
