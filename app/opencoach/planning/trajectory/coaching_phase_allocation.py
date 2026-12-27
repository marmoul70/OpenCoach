"""Allocation dynamique des phases de préparation.

Ce module répartit le temps disponible jusqu'à une course cible entre
les grandes phases de préparation.

Il ne génère aucune séance et aucune semaine détaillée.
Il fournit uniquement le cadre temporel de la trajectoire OpenCoach.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
)


class InsufficientPreparationTimeError(ValueError):
    """La course est trop proche pour respecter les phases minimales."""


@dataclass(frozen=True, slots=True)
class PhaseDurationPolicy:
    """Durées minimales et préférées d'une phase."""

    phase: TrainingPhase

    minimum_weeks: int
    preferred_weeks: int

    compressible: bool = True

    maximum_weeks: int | None = None

    extension_priority: int = 0

    def __post_init__(self) -> None:
        if self.minimum_weeks < 0:
            raise ValueError(
                "La durée minimale d'une phase ne peut pas être négative."
            )

        if self.preferred_weeks < self.minimum_weeks:
            raise ValueError(
                "La durée préférée ne peut pas être inférieure "
                "à la durée minimale."
            )

        if (
            self.maximum_weeks is not None
            and self.maximum_weeks < self.preferred_weeks
        ):
            raise ValueError(
                "La durée maximale ne peut pas être inférieure "
                "à la durée préférée."
            )

        if self.extension_priority < 0:
            raise ValueError(
                "La priorité d'extension ne peut pas être négative."
            )


@dataclass(frozen=True, slots=True)
class AllocatedTrainingPhase:
    """Phase effectivement positionnée dans la trajectoire."""

    phase: TrainingPhase

    start_date: date
    end_date: date

    allocated_weeks: int

    compressed: bool

    def __post_init__(self) -> None:
        if self.end_date < self.start_date:
            raise ValueError(
                "La fin de phase ne peut pas précéder son début."
            )

        if self.allocated_weeks <= 0:
            raise ValueError(
                "Une phase allouée doit durer au moins une semaine."
            )


@dataclass(frozen=True, slots=True)
class CoachingPhaseAllocation:
    """Résultat de l'allocation temporelle des phases."""

    planning_date: date

    target_race_date: date

    phases: tuple[
        AllocatedTrainingPhase,
        ...
    ]

    @property
    def total_weeks(self) -> int:
        return sum(
            phase.allocated_weeks
            for phase in self.phases
        )

    def phase_on(
        self,
        target_date: date,
    ) -> TrainingPhase | None:
        """Retourne la phase couvrant une date donnée."""

        for phase in self.phases:
            if (
                phase.start_date
                <= target_date
                <= phase.end_date
            ):
                return phase.phase

        return None


DEFAULT_PHASE_POLICIES = (
    PhaseDurationPolicy(
        phase=TrainingPhase.BASE,
        minimum_weeks=2,
        preferred_weeks=5,
        compressible=True,
        maximum_weeks=6,
        extension_priority=1,
    ),
    PhaseDurationPolicy(
        phase=TrainingPhase.BUILD,
        minimum_weeks=2,
        preferred_weeks=4,
        compressible=True,
        maximum_weeks=8,
        extension_priority=3,
    ),
    PhaseDurationPolicy(
        phase=TrainingPhase.SPECIFIC,
        minimum_weeks=2,
        preferred_weeks=4,
        compressible=True,
        maximum_weeks=8,
        extension_priority=3,
    ),
    PhaseDurationPolicy(
        phase=TrainingPhase.TAPER,
        minimum_weeks=1,
        preferred_weeks=2,
        compressible=False,
        maximum_weeks=2,
        extension_priority=0,
    ),
)


# Course courte (5 km, 10 km) : une semaine d'affûtage suffit, la semaine
# gagnée va au travail spécifique.
SHORT_RACE_MAX_KM = 10.5

SHORT_RACE_PHASE_POLICIES = tuple(
    PhaseDurationPolicy(
        phase=TrainingPhase.TAPER,
        minimum_weeks=1,
        preferred_weeks=1,
        compressible=False,
        maximum_weeks=1,
        extension_priority=0,
    )
    if policy.phase is TrainingPhase.TAPER
    else policy
    for policy in DEFAULT_PHASE_POLICIES
)


def phase_policies_for(distance_km: float | None) -> tuple[PhaseDurationPolicy, ...]:
    """Durées des phases selon la longueur de la course visée."""

    if distance_km is not None and distance_km <= SHORT_RACE_MAX_KM:
        return SHORT_RACE_PHASE_POLICIES
    return DEFAULT_PHASE_POLICIES


def allocate_coaching_phases(
    *,
    planning_date: date,
    target_race_date: date,
    policies: tuple[
        PhaseDurationPolicy,
        ...
    ] = DEFAULT_PHASE_POLICIES,
) -> CoachingPhaseAllocation:
    """Répartit dynamiquement le temps disponible entre les phases.

    Les semaines disponibles sont distribuées jusqu'à atteindre les
    durées préférées.

    Si le temps disponible est insuffisant, les phases compressibles
    sont réduites jusqu'à leurs minimums.

    Le taper est préservé en priorité lorsqu'il est déclaré
    non compressible.
    """

    if target_race_date <= planning_date:
        raise ValueError(
            "La course cible doit être postérieure "
            "à la date de planification."
        )

    available_days = (
        target_race_date
        - planning_date
    ).days

    available_weeks = max(
        1,
        (available_days + 6) // 7,
    )

    minimum_total = sum(
        policy.minimum_weeks
        for policy in policies
    )

    if available_weeks < minimum_total:
        # Course proche : on ne refuse plus de planifier. Les semaines
        # restantes sont attribuées à rebours, en protégeant d'abord
        # l'affûtage puis le travail spécifique.
        return _allocate_short_horizon(
            planning_date=planning_date,
            target_race_date=target_race_date,
            available_weeks=available_weeks,
            policies=policies,
        )

    allocated = {
        policy.phase: policy.minimum_weeks
        for policy in policies
    }

    remaining_weeks = (
        available_weeks
        - minimum_total
    )

    # Les phases non compressibles sont protégées :
    # elles atteignent leur durée préférée avant que
    # le surplus soit distribué aux phases compressibles.
    for policy in policies:
        if policy.compressible:
            continue

        while (
            remaining_weeks > 0
            and allocated[
                policy.phase
            ] < policy.preferred_weeks
        ):
            allocated[
                policy.phase
            ] += 1

            remaining_weeks -= 1

    compressible_policies = tuple(
        policy
        for policy in policies
        if policy.compressible
    )

    while remaining_weeks > 0:
        progressed = False

        for policy in compressible_policies:
            current = allocated[
                policy.phase
            ]

            if current >= policy.preferred_weeks:
                continue

            allocated[
                policy.phase
            ] += 1

            remaining_weeks -= 1
            progressed = True

            if remaining_weeks == 0:
                break

        if not progressed:
            break

    if remaining_weeks > 0:
        extension_policies = tuple(
            sorted(
                (
                    policy
                    for policy in policies
                    if policy.extension_priority > 0
                ),
                key=lambda policy: (
                    -policy.extension_priority,
                    tuple(
                        item.phase
                        for item in policies
                    ).index(
                        policy.phase
                    ),
                ),
            )
        )

        while remaining_weeks > 0:
            progressed = False

            for policy in extension_policies:
                current = allocated[
                    policy.phase
                ]

                if (
                    policy.maximum_weeks is not None
                    and current >= policy.maximum_weeks
                ):
                    continue

                allocated[
                    policy.phase
                ] += 1

                remaining_weeks -= 1
                progressed = True

                if remaining_weeks == 0:
                    break

            if not progressed:
                raise ValueError(
                    "Le délai disponible dépasse la capacité "
                    "d'extension des phases configurées."
                )

    phases: list[
        AllocatedTrainingPhase
    ] = []

    current_start = planning_date

    for policy in policies:
        weeks = allocated[
            policy.phase
        ]

        phase_end = (
            current_start
            + timedelta(
                weeks=weeks,
            )
            - timedelta(
                days=1,
            )
        )

        compressed = (
            weeks
            < policy.preferred_weeks
        )

        phases.append(
            AllocatedTrainingPhase(
                phase=policy.phase,
                start_date=current_start,
                end_date=phase_end,
                allocated_weeks=weeks,
                compressed=compressed,
            )
        )

        current_start = (
            phase_end
            + timedelta(
                days=1,
            )
        )

    return CoachingPhaseAllocation(
        planning_date=planning_date,
        target_race_date=target_race_date,
        phases=tuple(
            phases
        ),
    )


def calculate_minimum_preparation_weeks(
    policies: tuple[
        PhaseDurationPolicy,
        ...,
    ] = DEFAULT_PHASE_POLICIES,
) -> int:
    """Retourne le minimum absolu de semaines requis pour préparer une course."""

    return sum(
        policy.minimum_weeks
        for policy in policies
    )


def calculate_preferred_preparation_weeks(
    policies: tuple[
        PhaseDurationPolicy,
        ...
    ] = DEFAULT_PHASE_POLICIES,
) -> int:
    """Retourne l'horizon nominal de préparation d'une course.

    L'horizon correspond à la somme des durées préférées des phases.
    Il permet de distinguer une période de développement général
    d'une véritable préparation orientée vers une course cible.
    """

    return sum(
        policy.preferred_weeks
        for policy in policies
    )


def calculate_preparation_start_date(
    *,
    target_race_date: date,
    policies: tuple[
        PhaseDurationPolicy,
        ...
    ] = DEFAULT_PHASE_POLICIES,
) -> date:
    """Calcule la date nominale d'entrée en préparation spécifique."""

    preparation_weeks = (
        calculate_preferred_preparation_weeks(
            policies
        )
    )

    return (
        target_race_date
        - timedelta(
            weeks=preparation_weeks,
        )
    )


_SHORT_HORIZON_PRIORITY = (
    TrainingPhase.TAPER,
    TrainingPhase.SPECIFIC,
    TrainingPhase.BUILD,
    TrainingPhase.SPECIFIC,
    TrainingPhase.TAPER,
    TrainingPhase.BUILD,
    TrainingPhase.BASE,
    TrainingPhase.BASE,
)


def _allocate_short_horizon(
    *,
    planning_date: date,
    target_race_date: date,
    available_weeks: int,
    policies: tuple[
        PhaseDurationPolicy,
        ...
    ],
) -> CoachingPhaseAllocation:
    """Répartit un délai trop court pour les durées minimales."""

    order = tuple(policy.phase for policy in policies)
    preferred = {
        policy.phase: policy.preferred_weeks
        for policy in policies
    }
    allocated = {phase: 0 for phase in order}
    remaining = available_weeks

    for phase in _SHORT_HORIZON_PRIORITY:
        if remaining == 0:
            break
        if phase not in allocated:
            continue
        if allocated[phase] >= preferred[phase]:
            continue
        allocated[phase] += 1
        remaining -= 1

    phases: list[AllocatedTrainingPhase] = []
    current_start = planning_date
    for phase in order:
        weeks = allocated[phase]
        if weeks == 0:
            continue
        phase_end = (
            current_start
            + timedelta(weeks=weeks)
            - timedelta(days=1)
        )
        phases.append(
            AllocatedTrainingPhase(
                phase=phase,
                start_date=current_start,
                end_date=phase_end,
                allocated_weeks=weeks,
                compressed=True,
            )
        )
        current_start = phase_end + timedelta(days=1)

    return CoachingPhaseAllocation(
        planning_date=planning_date,
        target_race_date=target_race_date,
        phases=tuple(phases),
    )
