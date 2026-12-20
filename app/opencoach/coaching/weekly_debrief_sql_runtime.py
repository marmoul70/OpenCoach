"""Assemblage SQL du débrief hebdomadaire.

Cette couche fournit les repositories concrets nécessaires aux
briques métier T6.5 tout en restant indépendante du scheduler et
du transport HTTP.

Le contexte de planning de la semaine suivante sera raccordé dans
l'étape suivante.
"""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.weekly_debrief_closure import (
    WeeklyDebriefClosureService,
)
from opencoach.coaching.weekly_debrief_runtime_context import (
    WeeklyDebriefRuntimeFacts,
    build_weekly_debrief_runtime_facts,
)
from opencoach.database.models import (
    AthleteProfile,
    User,
)
from opencoach.database.repositories.sql_activity import (
    SqlActivityRepository,
)
from opencoach.coaching.programme import (
    IdleHistory,
    missing_profile_settings,
    reason_not_to_plan,
)
from opencoach.coaching.constraint_impact import (
    PHYSIOLOGICAL_CONSTRAINT_TYPES,
    blocked_training_dates,
)
from opencoach.coaching.training_cycle import usual_weekly_load
from opencoach.database.repositories.sql_athlete_constraint import (
    SqlAthleteConstraintRepository,
)
from opencoach.database.repositories.sql_race import SqlRaceRepository
from opencoach.services.training_cycle import SqlTrainingCycleReader
from opencoach.training import TrainingStatsService
from opencoach.training.load_scale import athlete_load_scale
from opencoach.database.repositories.sql_session_execution_analysis import (
    SqlSessionExecutionAnalysisRepository,
)
from opencoach.database.repositories.sql_training_session import (
    SqlTrainingSessionRepository,
)
from opencoach.database.repositories.sql_weekly_debrief import (
    SqlWeeklyDebriefRepository,
)
from opencoach.database.repositories.sql_weekly_training_plan import (
    SqlWeeklyTrainingPlanRepository,
)


def load_active_athlete_profile_ids(
    database: Session,
) -> tuple[UUID, ...]:
    """Charge tous les profils appartenant à un utilisateur actif."""

    statement = (
        select(
            AthleteProfile.id
        )
        .join(
            AthleteProfile.user
        )
        .where(
            User.active.is_(True)
        )
        .order_by(
            AthleteProfile.id
        )
    )

    return tuple(
        database.scalars(
            statement
        ).all()
    )


class SqlWeekContextReader:
    """Échelle de charge, charge habituelle et courses d'une semaine."""

    def __init__(self, database: Session) -> None:
        self.activities = SqlActivityRepository(database)
        self.sessions = SqlTrainingSessionRepository(database)
        self.races = SqlRaceRepository(database)
        self.cycle = SqlTrainingCycleReader(
            database,
            TrainingStatsService(
                self.activities,
                SqlTrainingSessionRepository(database),
            ),
        )

    def load_scale(
        self, athlete_profile_id: UUID, week_start: date
    ) -> float:
        return athlete_load_scale(
            self.activities, athlete_profile_id, week_start, self.sessions
        )

    def usual_load(
        self, athlete_profile_id: UUID, week_start: date
    ) -> float | None:
        usual = usual_weekly_load(
            self.cycle.past_weeks(
                athlete_profile_id, week_start, week_start
            )
        )
        return usual or None

    def race_dates(
        self, athlete_profile_id: UUID, week_start: date, week_end: date
    ) -> frozenset[date]:
        return frozenset(
            race.date
            for race in self.races.list_races_between(
                athlete_profile_id, week_start, week_end
            )
            if race.status in {"planned", "completed"}
        )


class SqlWeeklyDebriefRuntime:
    """Façade SQL concrète des composants hebdomadaires."""

    def __init__(
        self,
        database: Session,
    ) -> None:
        self.database = database

        self.training_sessions = (
            SqlTrainingSessionRepository(
                database
            )
        )

        self.activities = (
            SqlActivityRepository(
                database
            )
        )

        self.weekly_plans = (
            SqlWeeklyTrainingPlanRepository(
                database
            )
        )

        self.execution_analyses = (
            SqlSessionExecutionAnalysisRepository(
                database
            )
        )

        self.weekly_debriefs = (
            SqlWeeklyDebriefRepository(
                database
            )
        )

    def active_profile_ids(
        self,
    ) -> tuple[UUID, ...]:
        """Retourne les profils actifs du système."""

        return load_active_athlete_profile_ids(
            self.database
        )

    def build_runtime_facts(
        self,
        *,
        athlete_profile_id: UUID,
        reference_date: date,
    ) -> WeeklyDebriefRuntimeFacts:
        """Résout les faits runtime depuis les repositories SQL."""

        return build_weekly_debrief_runtime_facts(
            athlete_profile_id=athlete_profile_id,
            reference_date=reference_date,
            session_reader=self.training_sessions,
            activity_reader=self.activities,
        )

    def resolve_idle_week(
        self,
        *,
        athlete_profile_id: UUID,
        week_start: date,
        week_end: date,
    ) -> tuple[str | None, bool]:
        """Semaine sans séance faite : motif pour ne rien créer, et s'il y a eu
        malgré tout de l'entraînement hors programme."""

        training = self.database.execute(
            select(
                AthleteProfile.available_days,
                AthleteProfile.weekly_sessions,
            ).where(AthleteProfile.id == athlete_profile_id)
        ).one()
        missing = missing_profile_settings(training)
        if missing:
            return (
                "Profil incomplet : renseigne " + " et ".join(missing) + ".",
                False,
            )

        recent_start = week_end - timedelta(days=27)
        activities = self.activities.list_activities_between(
            athlete_profile_id, recent_start, week_end
        )
        sessions = self.training_sessions.list_sessions_between(
            athlete_profile_id, recent_start, week_end
        )

        def planned(weeks: int) -> bool:
            return (
                self.weekly_plans.get_plan_for_week(
                    athlete_profile_id,
                    week_start + timedelta(weeks=weeks),
                )
                is not None
            )

        trained = any(
            activity.start_at.date() >= week_start
            for activity in activities
        )
        reason = reason_not_to_plan(
            IdleHistory(
                next_week_planned=planned(1),
                recently_active=bool(activities)
                or any(
                    session.status == "completed" for session in sessions
                ),
                returning_from_stop=self._returns_next_week(
                    athlete_profile_id, recent_start, week_start
                ),
                planned_this_week=planned(0),
                planned_three_weeks_ago=planned(-3),
            )
        )
        return reason, trained

    def _returns_next_week(
        self, athlete_profile_id: UUID, recent_start: date, week_start: date
    ) -> bool:
        """Arrêt déclaré récemment, et terminé avant la fin de la semaine
        prochaine : l'athlète ne s'entraînait pas, mais revient."""

        next_week = week_start + timedelta(days=7)
        constraints = tuple(
            SqlAthleteConstraintRepository(self.database).list_overlapping(
                athlete_profile_id, recent_start, next_week + timedelta(days=6)
            )
        )
        stopped = any(
            item.constraint_type in PHYSIOLOGICAL_CONSTRAINT_TYPES
            and item.start_date < next_week
            for item in constraints
        )
        return stopped and len(blocked_training_dates(constraints, next_week)) < 7

    def build_closure_service(
        self,
    ) -> WeeklyDebriefClosureService:
        """Construit T6.5.3 avec toutes ses sources SQL réelles."""

        return WeeklyDebriefClosureService(
            session_reader=(
                self.training_sessions
            ),
            activity_reader=(
                self.activities
            ),
            weekly_plan_reader=(
                self.weekly_plans
            ),
            execution_analysis_reader=(
                self.execution_analyses
            ),
            debrief_repository=(
                self.weekly_debriefs
            ),
            week_context_reader=SqlWeekContextReader(
                self.database
            ),
        )
