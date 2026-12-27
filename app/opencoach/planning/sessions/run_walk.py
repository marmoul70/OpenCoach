"""Objectif « Partir de zéro » : séances d'alternance marche-course.

Règles pures. Huit semaines, de 8 × (1 min de course + 2 min de marche)
jusqu'à 30 minutes de course continue, trois sorties par semaine. Sur la
montre, la course est une étape de travail en endurance facile et la marche
une récupération sans cible (une montre qui sonne parce qu'on marche
découragerait un débutant). Cinq minutes de marche avant et après sont
conseillées dans la consigne, sans étape de plus.
"""

from __future__ import annotations

from dataclasses import dataclass

from opencoach.planning.sessions.prescription.intervals import (
    WorkDurationUnit,
    WorkInterval,
    WorkStructure,
    WorkStructureType,
)
from opencoach.planning.stimulus.training import TrainingStimulus

RUN_WALK_WEEKS = 8
# Sorties de course gardées par semaine (renfo à part).
RUN_WALK_SESSIONS_PER_WEEK = 3
WALK_EDGES_MINUTES = 5


@dataclass(frozen=True, slots=True)
class RunWalkStep:
    repetitions: int
    run_minutes: int
    walk_minutes: int

    @property
    def continuous(self) -> bool:
        return self.walk_minutes == 0

    @property
    def minutes(self) -> int:
        return self.repetitions * self.run_minutes + max(self.repetitions - 1, 0) * self.walk_minutes


PLAN: tuple[RunWalkStep, ...] = (
    RunWalkStep(8, 1, 2),
    RunWalkStep(6, 2, 2),
    RunWalkStep(5, 3, 2),
    RunWalkStep(4, 5, 2),
    RunWalkStep(3, 8, 2),
    RunWalkStep(2, 12, 2),
    RunWalkStep(2, 15, 1),
    RunWalkStep(1, 30, 0),
)


def is_run_walk(prescription: object) -> bool:
    """Séance enregistrée en marche-course (fractions en endurance facile)."""

    structure = prescription.get("work_structure") if isinstance(prescription, dict) else None
    return (
        isinstance(structure, dict)
        and structure.get("type") == WorkStructureType.INTERVALS.value
        and structure.get("stimulus") == TrainingStimulus.AEROBIC_EASY.value
    )


def step_for(week: int) -> RunWalkStep:
    """Séance de la semaine ``week`` du bloc (1 = la première)."""

    return PLAN[min(max(week, 1), RUN_WALK_WEEKS) - 1]


def describe(step: RunWalkStep) -> str:
    edges = f"Commence et termine par {WALK_EDGES_MINUTES} min de marche active."
    if step.continuous:
        return f"{step.run_minutes} min de course continue, tout doucement : tu dois pouvoir parler. {edges}"
    walk = "1 min" if step.walk_minutes == 1 else f"{step.walk_minutes} min"
    return (
        f"{step.repetitions} × ({step.run_minutes} min de course + {walk} de marche), "
        f"sans marche après la dernière. Cours tout doucement, assez pour pouvoir parler. {edges}"
    )


def title_for(step: RunWalkStep) -> str:
    return "Course continue" if step.continuous else "Marche-course"


def work_structure(step: RunWalkStep) -> WorkStructure:
    if step.continuous:
        return WorkStructure(
            structure_type=WorkStructureType.CONTINUOUS,
            stimulus=TrainingStimulus.AEROBIC_EASY,
            available_minutes=step.minutes,
            continuous_minutes=step.minutes,
            description=describe(step),
        )
    return WorkStructure(
        structure_type=WorkStructureType.INTERVALS,
        stimulus=TrainingStimulus.AEROBIC_EASY,
        available_minutes=step.minutes,
        intervals=(
            WorkInterval(
                repetitions=step.repetitions,
                work_duration=step.run_minutes,
                work_unit=WorkDurationUnit.MINUTES,
                recovery_duration=step.walk_minutes,
                recovery_unit=WorkDurationUnit.MINUTES,
            ),
        ),
        description=describe(step),
    )
