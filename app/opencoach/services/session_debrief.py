"""Rassemble le contexte d'un débrief de séance (base et météo)."""

from __future__ import annotations

from dataclasses import replace

import logging
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.activity_analysis import (
    ActivityAnalysisInput,
    analyze_activity,
)
from opencoach.coaching.athlete_feel import athlete_feel
from opencoach.coaching.training_effect import parse_training_effect, review_effect
from opencoach.coaching.endurance import LONG_RUN_SECONDS, EnduranceOuting
from opencoach.coaching.repetition_paces import review_repetitions
from opencoach.coaching.session_debrief import (
    COMPARISON_DAYS,
    DebriefContext,
    RepetitionSummary,
    build_session_debrief,
    repetition_summary,
)
from opencoach.database.models import (
    AthleteProfile,
    Race,
    WeeklyTrainingPlan,
    SessionExecutionAnalysis,
    TrainingSession as TrainingSessionModel,
)
from opencoach.database.repositories import (
    SqlActivityDetailRepository,
    SqlActivityRepository,
    SqlTrainingSessionRepository,
)
from opencoach.database.repositories.sql_daily_checkin import (
    SqlDailyCheckInRepository,
)
from opencoach.models import Activity, ActivityDetail, TrainingSession
from opencoach.services.coros_activity_record import coros_activity_record
from opencoach.services.effort_history import race_minutes_estimator
from opencoach.services.endurance import load_endurance_outings, refresh_endurance
from opencoach.training.activity_detail_view import first_position
from opencoach.training.heart_rate_quality import without_unreliable_heart_rate
from opencoach.training.session_execution.models import (
    SessionExecutionAssessment,
)
from opencoach.weather.activity_weather import (
    ActivityWeatherError,
    activity_weather,
)

logger = logging.getLogger(__name__)

NEXT_SESSION_DAYS = 7
_IGNORED_TYPES = frozenset({"rest", "supplementary"})


class SessionDebriefBuilder:
    """Complète l'analyse d'une séance au moment de sa validation.

    La météo est lue à la construction, avant toute écriture : l'appel
    réseau ne doit pas se faire pendant une transaction SQLite.
    """

    def __init__(
        self,
        db: Session,
        athlete_profile_id: UUID,
        activity_id: UUID,
        *,
        today: date | None = None,
        planned_peaks: dict | None = None,
    ) -> None:
        self.db = db
        # Pic de sortie longue prévu par le programme, par (nom, date) de course.
        self.planned_peaks = planned_peaks or {}
        self.athlete_profile_id = athlete_profile_id
        self.today = today or date.today()
        self.weather = self._load_weather(activity_id)
        self.earlier_outings = self._load_earlier_outings(activity_id)

    def __call__(
        self,
        session: TrainingSession,
        activity: Activity,
        detail: ActivityDetail | None,
        assessment: SessionExecutionAssessment,
    ) -> SessionExecutionAssessment:
        # FC douteuse : écartée comme dans l'analyse, et le mot du coach dit pourquoi.
        activity, detail, quality = without_unreliable_heart_rate(activity, detail)
        try:
            context = self._context(session, activity, detail)
        except Exception:
            # Le contexte enrichit le débrief, il ne bloque jamais la validation.
            logger.exception("Contexte du débrief indisponible.")
            context = DebriefContext(weather=self.weather)
        if not quality.reliable:
            context = replace(context, heart_rate_issue=quality.reason)
        return build_session_debrief(
            session=session,
            activity=activity,
            assessment=assessment,
            context=context,
        )

    def _load_weather(self, activity_id: UUID) -> dict | None:
        activity = SqlActivityRepository(self.db).get_activity(
            self.athlete_profile_id,
            activity_id,
        )
        if activity is None:
            return None
        # Sans trace GPS (tapis, salle), la météo n'explique rien.
        position = first_position(
            SqlActivityDetailRepository(self.db).get_activity_detail(
                self.athlete_profile_id,
                activity_id,
            )
        )
        if position is None:
            return None
        try:
            return activity_weather(
                latitude=position[0],
                longitude=position[1],
                start_at=activity.start_at,
                duration_seconds=(
                    activity.elapsed_time_seconds
                    or activity.moving_time_seconds
                    or 0
                ),
            )
        except ActivityWeatherError:
            return None

    def _load_earlier_outings(self, activity_id: UUID) -> tuple[EnduranceOuting, ...]:
        # Comme la météo : avant toute écriture, car les mesures manquantes
        # sont enregistrées au passage.
        try:
            activity = SqlActivityRepository(self.db).get_activity(
                self.athlete_profile_id,
                activity_id,
            )
            if activity is None or (activity.moving_time_seconds or 0) < LONG_RUN_SECONDS:
                return ()
            refresh_endurance(self.db, self.athlete_profile_id)
            return tuple(
                load_endurance_outings(
                    self.db,
                    self.athlete_profile_id,
                    today=self.today,
                    before=activity.start_at,
                )
            )
        except Exception:
            self.db.rollback()
            logger.exception("Sorties longues précédentes indisponibles.")
            return ()

    def _context(
        self,
        session: TrainingSession,
        activity: Activity,
        detail: ActivityDetail | None,
    ) -> DebriefContext:
        profile = self.db.get(AthleteProfile, self.athlete_profile_id)
        coros_detail = (
            coros_activity_record(self.db, self.athlete_profile_id, activity) or {}
        ).get("activity_detail")
        feel = athlete_feel(
            coros_activity_detail=coros_detail,
            intervals_feel=activity.feel,
        ) or {}
        analysis = analyze_activity(
            ActivityAnalysisInput(
                sport_type=activity.sport_type,
                moving_time_seconds=activity.moving_time_seconds,
                distance_m=activity.distance_m,
                elevation_gain_m=activity.elevation_gain_m,
                average_cadence=activity.average_cadence,
                detail=detail,
                session_type=session.type,
            )
        )
        effect = parse_training_effect(coros_detail)
        effect_review = (
            review_effect(
                effect,
                session.type,
                meters_per_km=(
                    activity.elevation_gain_m / (activity.distance_m / 1000)
                    if activity.elevation_gain_m and activity.distance_m
                    else None
                ),
            )
            if effect is not None
            else None
        )
        metrics = analysis.metrics if analysis is not None else {}
        checkin = SqlDailyCheckInRepository(self.db).get_for_date(
            self.athlete_profile_id,
            session.date,
        ) if profile is not None else None

        return DebriefContext(
            drift_percent=metrics.get("cardiac_drift_percent"),
            split_percent=metrics.get("pace_split_percent"),
            feel_level=feel.get("level"),
            feel_label=feel.get("label"),
            weather=self.weather,
            energy_rating=checkin.energy_rating if checkin else None,
            pain_rating=checkin.pain_wellness_rating if checkin else None,
            illness=bool(checkin and checkin.illness),
            recent_activities=tuple(
                SqlActivityRepository(self.db).list_activities_between(
                    self.athlete_profile_id,
                    session.date - timedelta(days=COMPARISON_DAYS),
                    session.date,
                )
            ),
            previous_repetitions=self._previous_repetitions(session),
            next_session=self._next_session(session),
            earlier_outings=self.earlier_outings,
            effect_review=effect_review,
            aerobic_effect=effect.aerobic if effect is not None else None,
            repetitions=review_repetitions(
                session,
                detail,
                temperature_c=(self.weather or {}).get("temperature_c"),
            ),
            week_type=self._week_type(session),
            **self._next_race(session),
            **self._next_long_run(session),
        )

    def _week_type(self, session: TrainingSession) -> str | None:
        monday = session.date - timedelta(days=session.date.weekday())
        return self.db.scalar(select(WeeklyTrainingPlan.week_type).where(
            WeeklyTrainingPlan.athlete_profile_id == self.athlete_profile_id,
            WeeklyTrainingPlan.week_start == monday,
        ))

    def _next_race(self, session: TrainingSession) -> dict:
        race = self.db.scalar(
            select(Race)
            .where(
                Race.athlete_profile_id == self.athlete_profile_id,
                Race.date > session.date,
                Race.status == "planned",
            )
            .order_by(Race.date)
            .limit(1)
        )
        if race is None:
            return {}
        return {
            "race_name": race.name,
            "race_day": race.date,
            "race_distance_km": race.distance_km,
            "race_elevation_gain_m": race.elevation_gain_m,
            "race_minutes": race.target_time_minutes,
            "race_expected_minutes": _expected_minutes(self.db, self.athlete_profile_id, race, session.date),
            "race_primary": str(race.priority) == "primary",
            "race_planned_peak": self.planned_peaks.get((race.name, race.date)),
        }

    def _next_long_run(self, session: TrainingSession) -> dict:
        """Prochaine sortie longue prévue dans les deux semaines."""

        upcoming = [
            item
            for item in SqlTrainingSessionRepository(self.db).list_sessions_between(
                self.athlete_profile_id,
                session.date + timedelta(days=1),
                session.date + timedelta(days=14),
            )
            if item.status == "planned" and item.type == "long_endurance" and item.id != session.id
        ]
        following = min(upcoming, key=lambda item: item.date, default=None)
        if following is None:
            return {}
        return {"next_long_day": following.date, "next_long_minutes": following.duration_minutes}

    def _previous_repetitions(
        self,
        session: TrainingSession,
    ) -> tuple[RepetitionSummary, ...]:
        rows = self.db.execute(
            select(TrainingSessionModel.date, SessionExecutionAnalysis.metrics)
            .join(
                SessionExecutionAnalysis,
                SessionExecutionAnalysis.training_session_id == TrainingSessionModel.id,
            )
            .where(
                TrainingSessionModel.athlete_profile_id == self.athlete_profile_id,
                TrainingSessionModel.type == session.type,
                TrainingSessionModel.date < session.date,
                SessionExecutionAnalysis.goal_type == "intervals",
            )
            .order_by(TrainingSessionModel.date.desc())
            .limit(12)
        ).all()
        return tuple(
            repetition_summary(
                day,
                {metric["key"]: metric for metric in metrics or []},
            )
            for day, metrics in rows
        )

    def _next_session(self, session: TrainingSession) -> TrainingSession | None:
        start = max(session.date + timedelta(days=1), self.today)
        upcoming = [
            item
            for item in SqlTrainingSessionRepository(self.db).list_sessions_between(
                self.athlete_profile_id,
                start,
                start + timedelta(days=NEXT_SESSION_DAYS),
            )
            if item.status == "planned"
            and item.type not in _IGNORED_TYPES
            and item.id != session.id
        ]
        return min(upcoming, key=lambda item: item.date, default=None)


def _expected_minutes(db: Session, athlete_profile_id: UUID, race, today: date) -> float | None:
    """Durée attendue de la course d'après l'historique (sans temps visé)."""

    if race.target_time_minutes:
        return None
    try:
        return race_minutes_estimator(db, athlete_profile_id=athlete_profile_id, today=today)(race)
    except Exception:  # noqa: BLE001 - une estimation manquante ne bloque pas le débrief
        logger.warning("Durée estimée de la course illisible", exc_info=True)
        return None
