from datetime import date, timedelta
from uuid import UUID

from opencoach.database.repositories import (
    ActivityRepository,
    TrainingSessionRepository,
)
from .load_estimation import (
    estimate_session_load,
)
from opencoach.models import Activity, TrainingSession

from .daily_load import DailyTrainingLoad
from .load_scale import CORRECTION_WINDOW_DAYS, athlete_load_scale
from .period_reads import PeriodActivities, PeriodSessions


class DailyTrainingLoadService:
    """Calcule la charge sportive réellement effectuée."""

    def __init__(
        self,
        activity_repository: ActivityRepository,
        training_session_repository: TrainingSessionRepository,
    ) -> None:
        self.activity_repository = activity_repository
        self.training_session_repository = (
            training_session_repository
        )
        self._load_scales: dict[tuple[UUID, date], float] = {}

    def over_period(
        self,
        athlete_profile_id: UUID,
        start: date,
        end: date,
    ) -> "DailyTrainingLoadService":
        """Même service, sorties et séances de la période lues une seule fois."""

        first = start - timedelta(days=CORRECTION_WINDOW_DAYS)
        service = DailyTrainingLoadService(
            PeriodActivities(self.activity_repository, athlete_profile_id, first, end),
            PeriodSessions(self.training_session_repository, athlete_profile_id, first, end),
        )
        service._load_scales = self._load_scales
        return service

    def load_scale(
        self,
        athlete_profile_id: UUID,
        reference_date: date,
    ) -> float:
        """Échelle charge estimée → charge mesurée de l'athlète."""

        key = (athlete_profile_id, reference_date)
        if key not in self._load_scales:
            self._load_scales[key] = athlete_load_scale(
                self.activity_repository,
                athlete_profile_id,
                reference_date,
                self.training_session_repository,
            )
        return self._load_scales[key]

    def calculate(
        self,
        athlete_profile_id: UUID,
        target_date: date,
    ) -> DailyTrainingLoad:
        """Calcule la charge réelle d'une journée."""

        activities = (
            self.activity_repository.list_activities_between(
                athlete_profile_id,
                target_date,
                target_date,
            )
        )

        sessions = (
            self.training_session_repository
            .list_sessions_between(
                athlete_profile_id,
                target_date,
                target_date,
            )
        )

        return self._summarize(
            athlete_profile_id,
            target_date,
            activities,
            sessions,
        )

    def calculate_range(
        self,
        athlete_profile_id: UUID,
        start_date: date,
        end_date: date,
    ) -> list[DailyTrainingLoad]:
        """Charge de chaque jour de la période, en deux requêtes au total."""

        activities = self.activity_repository.list_activities_between(
            athlete_profile_id,
            start_date,
            end_date,
        )
        sessions = self.training_session_repository.list_sessions_between(
            athlete_profile_id,
            start_date,
            end_date,
        )
        activities_by_day: dict[date, list[Activity]] = {}
        for activity in activities:
            day = (activity.start_at_local or activity.start_at).date()
            activities_by_day.setdefault(day, []).append(activity)
        sessions_by_day: dict[date, list[TrainingSession]] = {}
        for session in sessions:
            sessions_by_day.setdefault(session.date, []).append(session)
        days = (end_date - start_date).days + 1
        return [
            self._summarize(
                athlete_profile_id,
                day,
                activities_by_day.get(day, []),
                sessions_by_day.get(day, []),
            )
            for day in (start_date + timedelta(days=offset) for offset in range(days))
        ]

    def _summarize(
        self,
        athlete_profile_id: UUID,
        target_date: date,
        activities: list[Activity],
        sessions: list[TrainingSession],
    ) -> DailyTrainingLoad:
        """Synthèse d'une journée à partir de ses sorties et séances."""

        manual_sessions = [
            session
            for session in sessions
            if self._is_manual_completed_session(
                session,
            )
        ]

        total_duration_minutes = (
            sum(
                self._activity_duration_minutes(
                    activity,
                )
                for activity in activities
            )
            + sum(
                session.duration_minutes
                for session in manual_sessions
            )
        )

        total_distance_km = (
            sum(
                (activity.distance_m or 0.0)
                / 1000.0
                for activity in activities
            )
            + sum(
                session.distance_km or 0.0
                for session in manual_sessions
            )
        )

        total_elevation_gain_m = (
            sum(
                activity.elevation_gain_m or 0.0
                for activity in activities
            )
            + sum(
                session.elevation_gain_m or 0.0
                for session in manual_sessions
            )
        )

        measured_load = sum(
            activity.training_load or 0.0
            for activity in activities
        )

        scale = (
            self.load_scale(athlete_profile_id, target_date)
            if manual_sessions
            else 1.0
        )
        estimated_load = sum(
            estimate_session_load(
                session,
                scale,
            )
            for session in manual_sessions
        )

        sport_types = tuple(
            sorted(
                {
                    *(
                        activity.sport_type
                        for activity in activities
                    ),
                    *(
                        session.sport_type
                        for session in manual_sessions
                    ),
                }
            )
        )

        return DailyTrainingLoad(
            date=target_date,
            activities_count=len(
                activities,
            ),
            manual_sessions_count=len(
                manual_sessions,
            ),
            total_duration_minutes=(
                total_duration_minutes
            ),
            total_distance_km=round(
                total_distance_km,
                3,
            ),
            total_elevation_gain_m=round(
                total_elevation_gain_m,
                1,
            ),
            measured_load=round(
                measured_load,
                2,
            ),
            estimated_load=round(
                estimated_load,
                2,
            ),
            sport_types=sport_types,
        )

    @staticmethod
    def _is_manual_completed_session(
        session: TrainingSession,
    ) -> bool:
        """Détermine si une séance doit être comptée manuellement."""

        return (
            session.status == "completed"
            and session.activity_id is None
            and session.type != "rest"
        )

    @staticmethod
    def _activity_duration_minutes(
        activity: Activity,
    ) -> int:
        """Retourne la meilleure durée disponible pour une activité."""

        seconds = (
            activity.moving_time_seconds
            if activity.moving_time_seconds is not None
            else activity.elapsed_time_seconds
        )

        if seconds is None:
            return 0

        return round(
            seconds / 60,
        )
