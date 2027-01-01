"""Orchestration du planning hebdomadaire complet OpenCoach.

Ce service relie le moteur de trajectoire déterministe à la
génération concrète et à la persistance des séances.

Pipeline :

CurrentWeekCoachingInput
    -> build_current_week_coaching()
    -> WeeklyTrainingEnvelope
    -> génération personnalisée
    -> persistance des TrainingSession

Aucune règle sportive n'est définie ici.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Callable
from uuid import UUID

from opencoach.planning.trajectory.service import (
    CurrentWeekCoachingInput,
    CurrentWeekCoachingResult,
    build_current_week_coaching,
)

from opencoach.coaching.weekly_adaptation import (
    WeeklyAdaptationDecision,
)
from opencoach.coaching.weekly_adaptation_planning import (
    apply_weekly_adaptation_to_planning_input,
    apply_weekly_adaptation_to_planning_result,
)

from .application import (
    GenerateAndPersistTrainingWeekResult,
    GenerateAndPersistTrainingWeekService,
)


@dataclass(frozen=True, slots=True)
class GeneratePlannedTrainingWeekResult:
    """Résultat complet du planning hebdomadaire."""

    planning: CurrentWeekCoachingResult

    generation: GenerateAndPersistTrainingWeekResult

    @property
    def session_count(
        self,
    ) -> int:
        """Nombre de séances réellement persistées."""

        return (
            self.generation.session_count
        )


@dataclass(slots=True)
class GeneratePlannedTrainingWeekService:
    """Construit, génère et persiste une semaine complète."""

    generation_service: (
        GenerateAndPersistTrainingWeekService
    )

    # Décision du dernier débrief (optionnel) : une semaine recalculée en
    # cours de route garde l'allègement décidé le dimanche.
    adaptation_reader: (
        Callable[[UUID, date], WeeklyAdaptationDecision | None]
        | None
    ) = None

    def execute(
        self,
        *,
        athlete_profile_id: UUID,
        planning_input: CurrentWeekCoachingInput,
        physiological_reference_date: date | None = None,
        weekly_adaptation: (
            WeeklyAdaptationDecision | None
        ) = None,
        reconcile_from_date: date | None = None,
        additional_context: tuple[
            str,
            ...,
        ] = (),
    ) -> GeneratePlannedTrainingWeekResult:
        """Exécute le pipeline complet de coaching hebdomadaire."""

        if (
            weekly_adaptation is None
            and self.adaptation_reader is not None
        ):
            planning_date = planning_input.planning_date
            weekly_adaptation = self.adaptation_reader(
                athlete_profile_id,
                planning_date
                - timedelta(days=planning_date.weekday() + 7),
            )

        effective_planning_input = (
            planning_input
            if weekly_adaptation is None
            else apply_weekly_adaptation_to_planning_input(
                planning_input=planning_input,
                decision=weekly_adaptation,
            )
        )

        planning = (
            build_current_week_coaching(
                input_data=effective_planning_input,
            )
        )

        if weekly_adaptation is not None:
            planning = (
                apply_weekly_adaptation_to_planning_result(
                    planning=planning,
                    decision=weekly_adaptation,
                )
            )

        generation = (
            self.generation_service
            .execute(
                athlete_profile_id=(
                    athlete_profile_id
                ),
                envelope=(
                    planning.coaching.envelope
                ),
                reference_date=(
                    physiological_reference_date
                ),
                reconcile_from_date=(
                    reconcile_from_date
                ),
                additional_context=(
                    additional_context
                ),
            )
        )

        return GeneratePlannedTrainingWeekResult(
            planning=planning,
            generation=generation,
        )
