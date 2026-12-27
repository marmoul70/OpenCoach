"""Construction des entrées du planning hebdomadaire.

Ce module transforme les données consolidées du contexte OpenCoach
en entrée du moteur de trajectoire.

Il ne contient aucune règle de génération de séance.
"""

from __future__ import annotations

from opencoach.planning.weekly.masters_spacing import age_on
from opencoach.coaching.weekly_fatigue import load_absorbed
from opencoach.config.thresholds import get_threshold_settings
from opencoach.planning.readiness.goals import (
    build_race_readiness_goals,
)

from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, timedelta
from uuid import UUID

from opencoach.coaching.return_to_training_plan import (
    ReturnEngineSnapshot,
    apply_athlete_answers,
    merge_return_events,
)

from opencoach.coaching.training_cycle import (
    count_loading_weeks,
    loading_weeks_before_race,
    reference_without_light_weeks,
    with_starting_reference,
)

from opencoach.coaching.replanning.goal_resolution import (
    resolve_coaching_goal,
)
from opencoach.coaching.replanning.preparation_horizon import (
    resolve_preparation_horizon,
)

from opencoach.coaching.constraint_impact import (
    blocked_training_dates,
    evaluate_constraint_return_to_training,
    resume_date_in_week,
    constraints_require_weekly_recovery,
)

from opencoach.database.repositories.weekly_training_plan import (
    WeeklyTrainingPlanRepository,
)
from opencoach.planning.history.metrics import (
    calculate_training_history_metrics,
    resolve_weekly_duration_reference,
)
from opencoach.planning.history.service import (
    TrainingHistorySnapshotService,
)
from opencoach.planning.service import (
    PlanningContextService,
)
from opencoach.planning.return_to_training.clearance import (
    ReadinessAnswer,
    ReturnToTrainingReadiness,
)
from opencoach.planning.trajectory.event import (
    EventImpact,
    TrajectoryEvent,
    TrajectoryEventType,
)
from opencoach.planning.trajectory.service import (
    CurrentWeekCoachingInput,
)
from opencoach.planning.trajectory.race_impact import (
    build_primary_race_protection_dates,
    build_training_race_events,
    build_training_race_protection_dates_for_races,
    build_training_race_recovery_dates_for_races,
)
from opencoach.planning.weekly.schedule_types import (
    Weekday,
)

from opencoach.physiology.testing.models import (
    SportDiscipline,
)


class WeeklyPlanningContextError(RuntimeError):
    """Erreur de préparation du contexte hebdomadaire."""


@dataclass(frozen=True, slots=True)
class PreparedWeeklyPlanningContext:
    """Contexte prêt à être transmis au moteur de trajectoire."""

    athlete_profile_id: UUID

    planning_input: CurrentWeekCoachingInput

    sport_disciplines: tuple[
        SportDiscipline,
        ...,
    ]


@dataclass(slots=True)
class WeeklyPlanningContextBuilder:
    """Construit l'entrée complète du moteur hebdomadaire."""

    planning_context_service: PlanningContextService

    history_service: TrainingHistorySnapshotService

    # Lecture de la décision de volume de la semaine (optionnelle).
    weekly_plan_repository: WeeklyTrainingPlanRepository | None = None

    # Reprise suivie par l'athlète (optionnelle) : paliers et feu vert.
    return_progress_provider: (
        Callable[[UUID, date], ReturnEngineSnapshot | None] | None
    ) = None

    # Semaines passées et date d'ajout des courses (optionnel) : position
    # dans le cycle charge / récupération et dans la préparation.
    cycle_reader: object | None = None

    # Durée attendue d'une course d'après l'historique (optionnel).
    race_minutes_provider: (
        Callable[[UUID, date], Callable[[object], float | None]] | None
    ) = None

    # Objectif choisi sans course principale, pour une semaine (optionnel).
    training_goal_provider: Callable[[UUID, date], str | None] | None = None
    # Semaine du bloc de l'objectif (marche-course, reprise progressive).
    training_goal_week_provider: Callable[[UUID, date], int | None] | None = None

    def build(
        self,
        *,
        athlete_profile_id: UUID,
        planning_date: date,
        trajectory_start_date: date,
    ) -> PreparedWeeklyPlanningContext:
        """Prépare toutes les données nécessaires au planning."""

        context = (
            self.planning_context_service.build(
                athlete_profile_id,
                planning_date,
            )
        )

        constraints = tuple(getattr(context, "constraints", ()) or ())
        resume_date = resume_date_in_week(constraints, planning_date)
        if resume_date is not None:
            return self.build(
                athlete_profile_id=athlete_profile_id,
                planning_date=resume_date,
                trajectory_start_date=trajectory_start_date,
            )

        goal_resolution = resolve_coaching_goal(
            planning_date=planning_date,
            primary_race=context.primary_race,
        )

        primary_race = (
            goal_resolution.target_race
        )

        effective_trajectory_start_date = (
            trajectory_start_date
        )

        preparation_anchor_date = None

        if primary_race is not None:
            preparation_week_start = (
                resolve_preparation_horizon(
                    planning_date=planning_date,
                    target_race_date=(
                        primary_race.date
                    ),
                )
                .preparation_week_start_date
            )

            if planning_date < preparation_week_start:
                # La préparation commence le lundi suivant : la fin de
                # cette semaine reste en développement général.
                primary_race = None
            else:
                effective_trajectory_start_date = max(
                    trajectory_start_date,
                    preparation_week_start,
                )
                preparation_anchor_date = self._preparation_anchor(
                    preparation_week_start=preparation_week_start,
                    race_id=primary_race.id,
                    planning_date=planning_date,
                )

        if primary_race is None:
            target_race_date = None
            target_distance_km = None
            target_elevation_gain_m = None
        else:
            if primary_race.distance_km is None:
                raise WeeklyPlanningContextError(
                    "Indique la distance de ton objectif principal "
                    "sur la page de la course : sans elle, le coach "
                    "ne peut pas préparer tes semaines."
                )

            target_race_date = primary_race.date
            target_distance_km = (
                primary_race.distance_km
            )
            target_elevation_gain_m = (
                primary_race.elevation_gain_m
            )

        available_days = self._available_days(
            context.athlete.training.available_days
        )

        if not available_days:
            raise WeeklyPlanningContextError(
                "Choisis tes jours d'entraînement dans ton profil "
                "sportif (« Semaine type ») : sans eux, le coach ne "
                "peut pas placer tes séances."
            )

        blocked = blocked_training_dates(
            constraints,
            planning_date - timedelta(days=planning_date.weekday()),
        )
        if blocked:
            blocked_days = set(
                self._available_days([day.weekday() for day in blocked])
            )
            available_days = tuple(
                day for day in available_days if day not in blocked_days
            )

        today = date.today()
        # Le dimanche, le programme du lendemain tient compte de la sortie du
        # jour : l'historique s'arrête la veille de la date de référence.
        history_limit = (
            planning_date
            if planning_date == today + timedelta(days=1)
            else today
        )
        planning_week_start = planning_date - timedelta(
            days=planning_date.weekday()
        )
        past_weeks = (
            self.cycle_reader.past_weeks(
                athlete_profile_id,
                planning_week_start,
                today,
            )
            if self.cycle_reader is not None
            else ()
        )
        declared_minutes = getattr(
            context.athlete.training,
            "weekly_duration_minutes",
            None,
        )

        def adjusted(metrics):
            return with_starting_reference(
                reference_without_light_weeks(metrics, past_weeks),
                declared_minutes,
            )

        trajectory_history_reference_date = min(
            effective_trajectory_start_date,
            history_limit,
        )

        history_reference_date = min(
            planning_date,
            history_limit,
        )

        trajectory_history_snapshot = (
            self.history_service.build(
                athlete_profile_id,
                trajectory_history_reference_date,
            )
        )

        trajectory_history_metrics = (
            adjusted(calculate_training_history_metrics(
                trajectory_history_snapshot
            ))
        )

        if (
            history_reference_date
            == trajectory_history_reference_date
        ):
            history_snapshot = (
                trajectory_history_snapshot
            )

            history_metrics = (
                trajectory_history_metrics
            )

        else:
            history_snapshot = (
                self.history_service.build(
                    athlete_profile_id,
                    history_reference_date,
                )
            )

            history_metrics = (
                adjusted(calculate_training_history_metrics(
                    history_snapshot
                ))
            )

        training_race_events = (
            build_training_race_events(
                races=(
                    context.training_races
                ),
                history_metrics=(
                    history_metrics
                ),
            )
        )

        # L'objectif principal compte comme les autres : sans lui, rien ne
        # protégeait la veille de la course la plus importante.
        goal_race = (
            context.primary_race
            if context.primary_race is not None
            and context.primary_race.distance_km
            else None
        )

        reserved_race_dates = tuple(
            race.date
            for race in context.training_races
            if race.status == "planned"
        ) + ((goal_race.date,) if goal_race is not None else ())

        race_protection_dates = tuple(
            sorted(
                {
                    *build_training_race_protection_dates_for_races(
                        races=context.training_races,
                        history_metrics=history_metrics,
                    ),
                    *(
                        build_primary_race_protection_dates(
                            race=goal_race,
                            history_metrics=history_metrics,
                        )
                        if goal_race is not None
                        else ()
                    ),
                }
            )
        )

        race_recovery_dates = (
            build_training_race_recovery_dates_for_races(
                races=(
                    context.training_races
                    # L'objectif principal demande au moins autant de repos.
                    + (
                        (replace(goal_race, priority="training"),)
                        if goal_race is not None
                        else ()
                    )
                ),
                history_metrics=(
                    history_metrics
                ),
            )
        )

        return_snapshot = (
            self.return_progress_provider(
                athlete_profile_id,
                planning_date,
            )
            if self.return_progress_provider is not None
            else None
        )

        constraint_return_events = merge_return_events(
            self._constraint_return_events(
                context
            ),
            return_snapshot,
            planning_date,
        )

        return PreparedWeeklyPlanningContext(
            athlete_profile_id=(
                athlete_profile_id
            ),
            sport_disciplines=(
                self._sport_disciplines(
                    context.athlete.training.sport_disciplines
                )
            ),
            planning_input=(
                CurrentWeekCoachingInput(
                    trajectory_start_date=(
                        effective_trajectory_start_date
                    ),
                    planning_date=planning_date,
                    preparation_anchor_date=preparation_anchor_date,
                    loading_weeks_since_recovery=(
                        loading_weeks_before_race(
                            count_loading_weeks(past_weeks),
                            planning_date - timedelta(days=planning_date.weekday()),
                            _unloading_race_dates(context.training_races),
                        )
                    ),
                    training_race_dates=_unloading_race_dates(
                        context.training_races
                    ),
                    training_goal=(
                        self.training_goal_provider(
                            athlete_profile_id,
                            planning_date - timedelta(days=planning_date.weekday()),
                        )
                        if self.training_goal_provider is not None and target_race_date is None
                        else None
                    ),
                    training_goal_week=(
                        self.training_goal_week_provider(
                            athlete_profile_id,
                            planning_date - timedelta(days=planning_date.weekday()),
                        )
                        if self.training_goal_week_provider is not None and target_race_date is None
                        else None
                    ),
                    target_race_date=(
                        target_race_date
                    ),
                    target_distance_km=(
                        target_distance_km
                    ),
                    target_elevation_gain_m=(
                        target_elevation_gain_m
                    ),
                    trajectory_history_metrics=(
                        trajectory_history_metrics
                    ),
                    history_metrics=(
                        history_metrics
                    ),
                    events=(
                        training_race_events
                        + constraint_return_events
                    ),
                    reserved_race_dates=(
                        reserved_race_dates
                    ),
                    race_protection_dates=(
                        race_protection_dates
                    ),
                    race_recovery_dates=(
                        race_recovery_dates
                    ),
                    available_days=(
                        available_days
                    ),
                    target_session_count=(
                        context.athlete.training.weekly_sessions
                    ),
                    reference_weekly_duration_minutes=(
                        resolve_weekly_duration_reference(
                            history_metrics
                        )
                    ),
                    long_endurance_reference_minutes=(
                        history_metrics.long_endurance_reference_minutes
                    ),
                    long_run_capacity_minutes=(
                        history_metrics.long_run_capacity_minutes
                    ),
                    longest_run_30_days_minutes=(
                        history_metrics.longest_run_30_days_minutes
                    ),
                    athlete_age=age_on(
                        context.athlete.identity.birth_date, planning_date
                    ),
                    return_to_training_readiness=(
                        apply_athlete_answers(
                            self._return_to_training_readiness(
                                context
                            ),
                            return_snapshot,
                        )
                    ),
                    fatigue_requires_recovery=(
                        self._week_recovery(
                            athlete_profile_id=athlete_profile_id,
                            planning_date=planning_date,
                            context=context,
                        )
                    ),
                    athlete_schedule_constrained=(
                        bool(context.constraints)
                    ),
                    # La sortie longue progresse d'un cran depuis la
                    # dernière semaine connue : le dimanche, le premier
                    # cran est pour la semaine du lendemain.
                    readiness_reference_date=(
                        history_reference_date
                    ),
                    weekly_duration_cap_minutes=(
                        self._weekly_duration_cap(
                            athlete_profile_id=athlete_profile_id,
                            planning_date=planning_date,
                        )
                    ),
                    race_readiness_goals=(
                        build_race_readiness_goals(
                            # Course objectif même lointaine : la
                            # résolution d'objectif peut l'écarter tant
                            # que la préparation spécifique n'a pas
                            # commencé, mais elle reste à préparer.
                            primary_race=context.primary_race,
                            training_races=(
                                context.training_races
                            ),
                            expected_minutes=(
                                self.race_minutes_provider(
                                    athlete_profile_id,
                                    planning_date,
                                )
                                if self.race_minutes_provider is not None
                                else None
                            ),
                        )
                    ),
                )
            ),
        )

    def _preparation_anchor(
        self,
        *,
        preparation_week_start: date,
        race_id,
        planning_date: date,
    ) -> date:
        """Lundi où la préparation a réellement commencé.

        Course ajoutée en cours de route : les phases sont réparties depuis
        la semaine de l'ajout, pas depuis une date déjà passée.
        """

        added_on = (
            self.cycle_reader.race_added_on(race_id)
            if self.cycle_reader is not None and race_id is not None
            else None
        )
        if added_on is None:
            return preparation_week_start
        added_week = added_on - timedelta(days=added_on.weekday())
        return min(
            max(preparation_week_start, added_week),
            planning_date - timedelta(days=planning_date.weekday()),
        )

    def _week_recovery(
        self,
        *,
        athlete_profile_id: UUID,
        planning_date: date,
        context,
    ) -> bool:
        """Semaine allégée ou non.

        Une semaine commencée garde le type décidé à sa création (le
        dimanche) : une absence, une course ou « Pas le temps de tout faire ? »
        refont ses séances, pas sa nature. Sans cela, une semaine allégée
        décidée sur la fatigue du dimanche redevenait une semaine de charge dès
        que la forme était revenue, en milieu de semaine.
        """

        week_start = planning_date - timedelta(days=planning_date.weekday())
        if self.weekly_plan_repository is not None and date.today() >= week_start:
            plan = self.weekly_plan_repository.get_plan_for_week(athlete_profile_id, week_start)
            if plan is not None and plan.week_type:
                return plan.week_type == "recovery"
        return self._fatigue_requires_recovery(context)

    def _weekly_duration_cap(
        self,
        *,
        athlete_profile_id: UUID,
        planning_date: date,
    ) -> float | None:
        """Plafond demandé par l'athlète pour cette semaine, s'il existe."""

        if self.weekly_plan_repository is None:
            return None

        plan = self.weekly_plan_repository.get_plan_for_week(
            athlete_profile_id,
            planning_date - timedelta(days=planning_date.weekday()),
        )
        if plan is None or plan.volume_decision != "reduced":
            return None
        if plan.volume_cap_minutes is None or self.cycle_reader is None:
            return plan.volume_cap_minutes
        # Temps total de la semaine : les séances faites en ont déjà pris.
        done = self.cycle_reader.done_minutes(
            athlete_profile_id, plan.week_start
        )
        return max(plan.volume_cap_minutes - done, 30.0)

    @staticmethod
    def _sport_disciplines(
        values: list[str],
    ) -> tuple[
        SportDiscipline,
        ...,
    ]:
        """Convertit les préférences profil vers le domaine tests."""

        disciplines: list[
            SportDiscipline
        ] = []

        for value in values:
            try:
                discipline = (
                    SportDiscipline(
                        value
                    )
                )
            except ValueError as exc:
                raise WeeklyPlanningContextError(
                    "Le profil contient une discipline "
                    f"sportive invalide : {value}."
                ) from exc

            if discipline not in disciplines:
                disciplines.append(
                    discipline
                )

        return tuple(
            disciplines
        )


    @staticmethod
    def _available_days(
        values: list[int],
    ) -> tuple[Weekday, ...]:
        """Convertit les jours 0..6 du profil vers Weekday."""

        mapping = {
            0: Weekday.MONDAY,
            1: Weekday.TUESDAY,
            2: Weekday.WEDNESDAY,
            3: Weekday.THURSDAY,
            4: Weekday.FRIDAY,
            5: Weekday.SATURDAY,
            6: Weekday.SUNDAY,
        }

        try:
            return tuple(
                mapping[value]
                for value in values
            )

        except KeyError as exc:
            raise WeeklyPlanningContextError(
                "Le profil contient un jour "
                "d'entraînement invalide."
            ) from exc

    @staticmethod
    def _constraint_return_events(
        context,
    ) -> tuple[
        TrajectoryEvent,
        ...,
    ]:
        """Convertit les interruptions physiologiques en événements.

        Une maladie ou blessure prolongée récemment terminée est
        transmise au resolver RETURN_TO_TRAINING existant.

        Les contraintes logistiques ne deviennent jamais des
        événements physiologiques.
        """

        planning_date = getattr(
            context,
            "planning_date",
            None,
        )

        if planning_date is None:
            return ()

        events: list[
            TrajectoryEvent
        ] = []

        for constraint in tuple(
            getattr(
                context,
                "constraints",
                (),
            )
        ):
            impact = (
                evaluate_constraint_return_to_training(
                    constraint=constraint,
                    reference_date=planning_date,
                )
            )

            if not impact.requires_return_to_training:
                continue

            if constraint.constraint_type == "illness":
                event_type = (
                    TrajectoryEventType.ILLNESS
                )
            elif constraint.constraint_type == "injury":
                event_type = (
                    TrajectoryEventType.INJURY
                )
            else:
                continue

            event_impact = (
                EventImpact.HIGH
                if impact.disruption_days >= 7
                else EventImpact.MODERATE
            )

            events.append(
                TrajectoryEvent(
                    event_id=(
                        "constraint:"
                        f"{constraint.id}"
                    ),
                    event_type=event_type,
                    start_date=constraint.start_date,
                    end_date=constraint.end_date,
                    impact=event_impact,
                )
            )

        return tuple(
            events
        )

    @staticmethod
    def _return_to_training_readiness(
        context,
    ) -> ReturnToTrainingReadiness:
        """Construit l'état de reprise à partir du Readiness objectif.

        Les données physiologiques peuvent empêcher une reprise lorsque
        la récupération paraît insuffisante.

        Elles ne peuvent jamais confirmer seules que l'athlète est
        suffisamment récupéré ou qu'il ne présente plus de symptômes.
        Ces confirmations restent déclaratives.
        """

        assessment = getattr(
            context,
            "readiness",
            None,
        )

        if assessment is None:
            return ReturnToTrainingReadiness()

        readiness = assessment.readiness

        recovery_insufficient = (
            readiness.level
            in {
                "very_low",
                "low",
            }
            or readiness.critical_count > 0
            or (
                "prefer_recovery_or_rest"
                in readiness.training_constraints
            )
        )

        recovery_sufficient = (
            ReadinessAnswer.NO
            if recovery_insufficient
            else ReadinessAnswer.UNKNOWN
        )

        return ReturnToTrainingReadiness(
            blocking_symptoms=(
                ReadinessAnswer.UNKNOWN
            ),
            recovery_sufficient=(
                recovery_sufficient
            ),
            clearance_confirmed=(
                ReadinessAnswer.UNKNOWN
            ),
        )

    @staticmethod
    def _fatigue_requires_recovery(
        context,
    ) -> bool:
        """Détermine si la fatigue justifie une décharge hebdomadaire.

        La décision s'appuie exclusivement sur le DailyReadiness déjà
        calculé. Elle ne remplace pas l'adaptation quotidienne des
        séances : elle indique seulement au moteur de trajectoire qu'une
        réduction structurelle de la charge hebdomadaire est nécessaire.
        """

        constraints = tuple(
            getattr(
                context,
                "constraints",
                (),
            )
        )

        planning_date = getattr(
            context,
            "planning_date",
            None,
        )

        if (
            constraints
            and planning_date is not None
            and constraints_require_weekly_recovery(
                constraints=constraints,
                reference_date=planning_date,
            )
        ):
            return True

        assessment = context.readiness

        if assessment is None:
            return False

        readiness = assessment.readiness

        # Forme très négative après la sortie longue, corps qui récupère
        # bien : la semaine de charge est gardée.
        if load_absorbed(
            readiness,
            critical_balance=(
                get_threshold_settings().readiness.training_load.critical_balance
            ),
        ):
            return False

        if (
            "prefer_recovery_or_rest"
            in readiness.training_constraints
        ):
            return True

        if readiness.critical_count > 0:
            return True

        return readiness.level in {
            "very_low",
            "low",
        }


def _unloading_race_dates(races) -> tuple:
    """Courses qui allègent les semaines autour : pas les courses
    d'entraînement, courues dans le programme."""

    return tuple(
        race.date for race in races
        if getattr(race, "race_role", None) != "training"
    )
