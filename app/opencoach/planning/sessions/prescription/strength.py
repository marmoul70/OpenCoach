"""Exercices de renforcement par phase d'entraînement.

Le renforcement est décrit par de vrais exercices (séries × répétitions)
plutôt que par une durée globale. Le contenu suit la phase :

- base : force générale et technique, au poids du corps ou peu chargé ;
- développement : force plus lourde et unilatérale ;
- spécifique : pliométrie et excentrique pour encaisser les descentes ;
- affûtage, récupération, reprise : entretien léger.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass, replace

from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase


@dataclass(frozen=True, slots=True)
class StrengthExercise:
    name: str
    sets: int
    reps: str

    def describe(self) -> str:
        return f"{self.name} {self.sets} × {self.reps}"


def _exercise(name: str, sets: int, reps: str) -> StrengthExercise:
    return StrengthExercise(name=name, sets=sets, reps=reps)


_LOWER_BODY: dict[str, tuple[StrengthExercise, ...]] = {
    "general": (
        _exercise("Squat gobelet", 3, "12"),
        _exercise("Fentes arrière", 3, "10 par jambe"),
        _exercise("Pont fessier unipodal", 3, "12 par jambe"),
        _exercise("Mollets excentriques sur marche", 3, "15"),
        _exercise("Montées sur banc (step-up)", 3, "10 par jambe"),
    ),
    "strength": (
        _exercise("Squat bulgare chargé", 4, "8 par jambe"),
        _exercise("Soulevé de terre unipodal", 3, "8 par jambe"),
        _exercise("Step-up chargé", 3, "8 par jambe"),
        _exercise("Mollets lestés", 4, "12"),
        _exercise("Squats sautés", 3, "6"),
    ),
    "specific": (
        _exercise("Descente de marche excentrique (step-down)", 3, "10 par jambe"),
        _exercise("Fentes sautées", 3, "6 par jambe"),
        _exercise("Chaise isométrique", 3, "45 s"),
        _exercise("Bonds alternés", 3, "20 m"),
        _exercise("Squats sautés", 3, "8"),
    ),
    "maintenance": (
        _exercise("Squat au poids du corps", 2, "10"),
        _exercise("Pont fessier", 2, "12"),
        _exercise("Mollets sur marche", 2, "15"),
    ),
}

_CORE: dict[str, tuple[StrengthExercise, ...]] = {
    "general": (
        _exercise("Gainage ventral", 3, "30 s"),
        _exercise("Gainage latéral", 3, "20 s par côté"),
        _exercise("Dead bug", 3, "10"),
        _exercise("Bird dog", 3, "10 par côté"),
    ),
    "strength": (
        _exercise("Gainage ventral", 3, "45 s"),
        _exercise("Gainage latéral avec levée de jambe", 3, "30 s par côté"),
        _exercise("Pallof press (élastique)", 3, "10 par côté"),
        _exercise("Superman", 3, "12"),
    ),
    "specific": (
        _exercise("Mountain climbers", 3, "30 s"),
        _exercise("Gainage latéral", 3, "40 s par côté"),
        _exercise("Rotations russes", 3, "20"),
        _exercise("Hip thrust unipodal", 3, "10 par jambe"),
    ),
    "maintenance": (
        _exercise("Gainage ventral", 2, "30 s"),
        _exercise("Gainage latéral", 2, "20 s par côté"),
        _exercise("Dead bug", 2, "10"),
    ),
}

_LEVEL_BY_PHASE = {
    TrainingPhase.FOUNDATION: "general",
    TrainingPhase.BASE: "general",
    TrainingPhase.BUILD: "strength",
    TrainingPhase.SPECIFIC: "specific",
}

# Durée moyenne d'un exercice (séries + récupération).
_MINUTES_PER_EXERCISE = 4


def build_strength_exercises(
    *,
    stimulus: TrainingStimulus,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int = 1,
) -> tuple[StrengthExercise, ...]:
    """Exercices adaptés à la phase et au temps disponible."""

    library = (
        _CORE
        if stimulus is TrainingStimulus.STRENGTH_CORE
        else _LOWER_BODY
    )
    level = _LEVEL_BY_PHASE.get(phase, "maintenance")
    exercises = library[level]

    count = max(
        min(3, len(exercises)),
        min(len(exercises), available_minutes // _MINUTES_PER_EXERCISE),
    )
    # Rotation : on ne commence pas toujours par le même exercice.
    start = (phase_week_index - 1) % len(exercises)
    selected = tuple(
        exercises[(start + offset) % len(exercises)]
        for offset in range(count)
    )

    # Progression : une série de plus à partir de la 3e semaine, si le
    # temps disponible le permet.
    if (
        level != "maintenance"
        and phase_week_index >= 3
        and available_minutes >= count * (_MINUTES_PER_EXERCISE + 1)
    ):
        selected = tuple(
            replace(exercise, sets=min(exercise.sets + 1, 4))
            for exercise in selected
        )
    return selected


def describe_strength_exercises(
    exercises: tuple[StrengthExercise, ...],
    *,
    phase: TrainingPhase | None = None,
) -> str:
    lines = "; ".join(
        f"{index}) {exercise.describe()}"
        for index, exercise in enumerate(exercises, start=1)
    )
    execution = (
        "sauts explosifs, réceptions souples et contrôlées"
        if phase is TrainingPhase.SPECIFIC
        else "exécution lente et contrôlée"
    )
    return (
        f"Exercices : {lines}. Récupération 60 à 90 s entre les séries, "
        f"{execution}."
    )
