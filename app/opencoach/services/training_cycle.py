"""Lecture en base de la position de l'athlète dans sa préparation."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from opencoach.coaching.training_cycle import PastWeek
from opencoach.database.models import Race as RaceModel
from opencoach.database.models import TrainingSession as TrainingSessionModel
from opencoach.database.models import WeeklyTrainingPlan as WeeklyTrainingPlanModel
from opencoach.training.period_reads import over_period

# Six semaines : quatre de charge et jusqu'à deux allégées.
HISTORY_WEEKS = 6


class SqlTrainingCycleReader:
    """Semaines passées et date d'ajout d'une course."""

    def __init__(self, db: Session, training_stats_service) -> None:
        self.db = db
        self.training_stats_service = training_stats_service

    def past_weeks(
        self,
        athlete_profile_id: UUID,
        before_week_start: date,
        today: date,
    ) -> tuple[PastWeek, ...]:
        """Semaines précédant ``before_week_start``, de la plus ancienne à la plus récente."""

        first = before_week_start - timedelta(weeks=HISTORY_WEEKS)
        types = dict(
            self.db.execute(
                select(
                    WeeklyTrainingPlanModel.week_start,
                    WeeklyTrainingPlanModel.week_type,
                ).where(
                    WeeklyTrainingPlanModel.athlete_profile_id
                    == athlete_profile_id,
                    WeeklyTrainingPlanModel.week_start >= first,
                    WeeklyTrainingPlanModel.week_start < before_week_start,
                )
            ).all()
        )
        stats_service = over_period(
            self.training_stats_service,
            athlete_profile_id,
            first,
            before_week_start - timedelta(days=1),
        )
        weeks = []
        for index in range(HISTORY_WEEKS):
            start = first + timedelta(weeks=index)
            end = start + timedelta(days=6)
            stats = stats_service.calculate(
                athlete_profile_id, start, end
            )
            weeks.append(
                PastWeek(
                    week_start=start,
                    week_type=types.get(start),
                    load=float(stats.total_load or 0.0),
                    minutes=float(stats.total_duration_minutes or 0.0),
                    # Le dimanche, la semaine est considérée comme faite.
                    complete=end <= today,
                )
            )
        return tuple(weeks)

    def done_minutes(self, athlete_profile_id: UUID, week_start: date) -> int:
        """Minutes des séances déjà faites dans la semaine."""

        return int(
            self.db.scalar(
                select(
                    func.coalesce(func.sum(TrainingSessionModel.duration_minutes), 0)
                ).where(
                    TrainingSessionModel.athlete_profile_id == athlete_profile_id,
                    TrainingSessionModel.date >= week_start,
                    TrainingSessionModel.date <= week_start + timedelta(days=6),
                    TrainingSessionModel.status == "completed",
                )
            )
            or 0
        )

    def race_added_on(self, race_id: UUID) -> date | None:
        created_at = self.db.scalar(
            select(RaceModel.created_at).where(RaceModel.id == race_id)
        )
        return created_at.date() if created_at is not None else None
