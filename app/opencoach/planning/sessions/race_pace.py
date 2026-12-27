"""Séances à l'allure objectif pour une course sur route (semi, marathon).

Règles pures. En phase spécifique, le travail se fait à l'allure du jour J
(Daniels, Pfitzinger) : des blocs de 8 à 25 minutes à l'allure visée, avec
une courte récupération en trottinant. L'allure vient du temps visé, sinon de
l'estimation du coach (``planning/race_estimate.py``). Sur la montre, les
blocs sont guidés à l'allure, à 5 s/km près.
"""

from __future__ import annotations

from opencoach.planning.sessions.prescription.intervals import (
    WorkDurationUnit,
    WorkInterval,
    WorkStructure,
    WorkStructureType,
)
from opencoach.planning.sessions.prescription.physiological import StimulusIntensityPolicy
from opencoach.planning.stimulus.training import TrainingStimulus

# Course sur route : au-delà d'un 10 km, jusqu'au marathon, peu de relief.
MIN_DISTANCE_KM = 10.5
MAX_DISTANCE_KM = 43.0
MAX_ELEVATION_PER_KM = 10.0
# Marathon et au-delà de 30 km : blocs plus longs, allure plus lente.
MARATHON_FROM_KM = 30.0

# (répétitions, minutes de travail, minutes de récupération) semaine après semaine.
_HALF_STEPS = ((3, 8, 2), (3, 10, 2), (2, 15, 3), (3, 12, 2))
_MARATHON_STEPS = ((2, 15, 3), (3, 15, 3), (2, 25, 3), (3, 20, 3))


def applies(*, distance_km: float, elevation_gain_m: float | None, minutes: float | None) -> bool:
    """Course sur route entre le 10 km et le marathon, avec un temps connu."""

    if minutes is None or minutes <= 0 or not MIN_DISTANCE_KM < distance_km <= MAX_DISTANCE_KM:
        return False
    return (elevation_gain_m or 0.0) / distance_km < MAX_ELEVATION_PER_KM


def pace_seconds_per_km(*, distance_km: float, minutes: float) -> float:
    return minutes * 60 / distance_km


def label(distance_km: float) -> str:
    if distance_km >= MARATHON_FROM_KM:
        return "marathon"
    return "semi" if 18 <= distance_km <= 25 else "course"


def readable_pace(seconds_per_km: float) -> str:
    seconds = round(seconds_per_km)
    return f"{seconds // 60}:{seconds % 60:02d} /km"


def work_structure(
    *, distance_km: float, pace: float, available_minutes: int, phase_week_index: int,
) -> WorkStructure:
    steps = _MARATHON_STEPS if distance_km >= MARATHON_FROM_KM else _HALF_STEPS
    reps, work, rest = steps[(max(phase_week_index, 1) - 1) % len(steps)]
    # La séance tient dans le temps donné : on retire des blocs, jamais moins de deux.
    while reps > 2 and reps * work + (reps - 1) * rest > available_minutes:
        reps -= 1
    while reps * work + (reps - 1) * rest > available_minutes and work > 6:
        work -= 2
    rest_text = f"{rest} min en trottinant"
    description = (
        f"{reps} × {work} min à l'allure {label(distance_km)} ({readable_pace(pace)}), "
        f"{rest_text} entre les blocs. Tiens l'allure dès le premier bloc, sans la dépasser : "
        "c'est celle du jour J, elle doit devenir naturelle."
    )
    return WorkStructure(
        structure_type=WorkStructureType.INTERVALS,
        stimulus=TrainingStimulus.RACE_SPECIFIC,
        available_minutes=available_minutes,
        intervals=(
            WorkInterval(
                repetitions=reps,
                work_duration=work,
                work_unit=WorkDurationUnit.MINUTES,
                recovery_duration=rest,
                recovery_unit=WorkDurationUnit.MINUTES,
            ),
        ),
        description=description,
    )


def intensity_policy(*, distance_km: float, pace: float, vma_kmh: float | None) -> StimulusIntensityPolicy:
    """Allure visée en % de VMA, resserrée à quelques secondes près par le moteur."""

    marathon = distance_km >= MARATHON_FROM_KM
    center = None
    if vma_kmh:
        center = round(3600 / pace / vma_kmh * 100, 1)
    return StimulusIntensityPolicy(
        rpe_min=5 if marathon else 6,
        rpe_max=7 if marathon else 8,
        heart_rate_zone="z3" if marathon else "z4",
        vma_min=(center - 6) if center else None,
        vma_max=(center + 6) if center else None,
        vma_center=center,
        guidance=(
            f"Allure {label(distance_km)} : {readable_pace(pace)}.",
            "Régulier d'un bloc à l'autre : c'est l'allure du jour J, pas plus vite.",
        ),
    )
