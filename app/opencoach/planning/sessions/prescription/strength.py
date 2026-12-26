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

import re

from opencoach.planning.sessions.variant_preferences import (
    is_favorite,
    without_avoided,
)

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
        _exercise("Fentes latérales", 3, "8 par côté"),
        _exercise("Hip thrust", 3, "12"),
        _exercise("Fente avant", 3, "10 par jambe"),
    ),
    "strength": (
        _exercise("Squat bulgare chargé", 4, "8 par jambe"),
        _exercise("Soulevé de terre unipodal", 3, "8 par jambe"),
        _exercise("Step-up chargé", 3, "8 par jambe"),
        _exercise("Mollets lestés", 4, "12"),
        _exercise("Squats sautés", 3, "6"),
        _exercise("Nordic hamstring (ischios)", 3, "5"),
        _exercise("Squat sumo chargé", 3, "10"),
    ),
    "specific": (
        _exercise("Descente de marche excentrique (step-down)", 3, "10 par jambe"),
        _exercise("Fentes sautées", 3, "6 par jambe"),
        _exercise("Chaise isométrique", 3, "45 s"),
        _exercise("Bonds alternés", 3, "20 m"),
        _exercise("Squats sautés", 3, "8"),
        _exercise("Fentes marchées lentes (excentrique)", 3, "10 par jambe"),
        _exercise("Sauts sur un pied", 3, "10 par jambe"),
        _exercise("Pogo jumps", 3, "20"),
        _exercise("Patineur", 3, "10 par côté"),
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

# Haut du corps (bras, dos, épaules) : posture et bras qui travaillent en
# côte et aux bâtons, sans prise de masse inutile.
_UPPER_BODY: dict[str, tuple[StrengthExercise, ...]] = {
    "general": (
        _exercise("Pompes (sur les genoux si besoin)", 3, "10"),
        _exercise("Rowing élastique", 3, "12"),
        _exercise("Y-T-W au sol (dos)", 3, "8 de chaque"),
        _exercise("Dips sur chaise", 3, "10"),
        _exercise("Développé épaules léger", 3, "12"),
    ),
    "strength": (
        _exercise("Pompes", 4, "12"),
        _exercise("Rowing haltère unilatéral", 3, "10 par bras"),
        _exercise("Développé militaire haltères", 3, "10"),
        _exercise("Tirage élastique buste penché", 3, "12"),
        _exercise("Curl biceps + extension triceps", 3, "12"),
    ),
    "specific": (
        _exercise("Pompes explosives", 3, "8"),
        _exercise("Tirage bâtons à l'élastique (gestuelle trail)", 3, "20"),
        _exercise("Rowing inversé sous une table", 3, "10"),
        _exercise("Gainage avec toucher d'épaule", 3, "20"),
        _exercise("Dips", 3, "10"),
    ),
    "maintenance": (
        _exercise("Pompes", 2, "8"),
        _exercise("Rowing élastique", 2, "12"),
        _exercise("Y-T-W au sol (dos)", 2, "6 de chaque"),
    ),
}

# Corps entier : mouvements globaux qui enchaînent jambes, tronc et bras.
_FULL_BODY: dict[str, tuple[StrengthExercise, ...]] = {
    "general": (
        _exercise("Squat + développé (thruster léger)", 3, "10"),
        _exercise("Fente arrière + rowing élastique", 3, "8 par jambe"),
        _exercise("Soulevé de terre roumain", 3, "10"),
        _exercise("Pompes", 3, "10"),
        _exercise("Gainage ventral", 3, "30 s"),
    ),
    "strength": (
        _exercise("Kettlebell swing", 4, "15"),
        _exercise("Squat goblet + développé", 3, "10"),
        _exercise("Soulevé de terre roumain unipodal", 3, "8 par jambe"),
        _exercise("Rowing renegade (planche + rowing)", 3, "8 par bras"),
        _exercise("Fentes marchées chargées", 3, "10 par jambe"),
    ),
    "specific": (
        _exercise("Burpees", 3, "10"),
        _exercise("Fentes sautées", 3, "6 par jambe"),
        _exercise("Mountain climbers", 3, "30 s"),
        _exercise("Thruster", 3, "10"),
        _exercise("Gainage dynamique (planche-pompe)", 3, "10"),
        _exercise("Squat jacks", 3, "12"),
    ),
    "maintenance": (
        _exercise("Squat au poids du corps", 2, "12"),
        _exercise("Pompes", 2, "8"),
        _exercise("Gainage ventral", 2, "30 s"),
    ),
}

# La séance « tronc » alterne d'une semaine à l'autre : tronc, haut du
# corps, corps entier (les phases d'entretien restent sur le tronc).
CORE_SESSION_FOCUSES = ("core", "upper", "full")
CORE_SESSION_TITLES = {
    "core": "Renforcement du tronc",
    "upper": "Renforcement haut du corps (bras, dos)",
    "full": "Renforcement corps entier",
}
_CORE_LIBRARIES = {"core": _CORE, "upper": _UPPER_BODY, "full": _FULL_BODY}


def core_session_focus(phase: TrainingPhase, phase_week_index: int) -> str:
    """Contenu de la séance « tronc » de la semaine."""

    if _LEVEL_BY_PHASE.get(phase, "maintenance") == "maintenance":
        return "core"
    return CORE_SESSION_FOCUSES[(phase_week_index - 1) % len(CORE_SESSION_FOCUSES)]


_LEVEL_BY_PHASE = {
    TrainingPhase.FOUNDATION: "general",
    TrainingPhase.BASE: "general",
    TrainingPhase.BUILD: "strength",
    TrainingPhase.SPECIFIC: "specific",
}

# Temps réel d'une séance : mise en route, puis chaque série = effort + récupération.
_WARMUP_MINUTES = 4
# Séance en circuit (comme la séance guidée) : tous les exercices une fois, puis le tour suivant.
TRANSITION_SECONDS = 15
ROUND_REST_SECONDS = 90
_SECONDS_PER_REP = 3
# Au-delà, la séance devient trop longue pour un coureur.
_MAX_EXERCISES = 5
_MIN_EXERCISES = 2
_MIN_SETS = 2
_TWO_SIDED = re.compile(r"par (?:jambe|côté|bras)|de chaque")


def _set_seconds(exercise: StrengthExercise) -> int:
    """Effort d'une série (les deux côtés si l'exercice se fait de chaque côté)."""

    match = re.match(r"(\d+)\s*(s|m)?\b", exercise.reps)
    number = int(match.group(1)) if match else 10
    # Tenue en secondes, ou quelques mètres : environ une seconde par unité.
    work = number if match and match.group(2) else number * _SECONDS_PER_REP
    return work * (2 if _TWO_SIDED.search(exercise.reps) else 1)


def strength_minutes(exercises: tuple[StrengthExercise, ...]) -> float:
    """Durée réaliste d'une séance en circuit, comme la séance guidée : mise en route, efforts,
    15 s de transition entre deux exercices d'un tour et 90 s de pause entre deux tours."""

    if not exercises:
        return float(_WARMUP_MINUTES)
    effort = sum(exercise.sets * _set_seconds(exercise) for exercise in exercises)
    steps = sum(exercise.sets for exercise in exercises)
    rounds = max(exercise.sets for exercise in exercises)
    seconds = effort + (steps - rounds) * TRANSITION_SECONDS + (rounds - 1) * ROUND_REST_SECONDS
    return _WARMUP_MINUTES + seconds / 60


def _fit(exercises: list[StrengthExercise], available_minutes: int) -> tuple[StrengthExercise, ...]:
    """Tient dans le temps donné : moins d'exercices d'abord, puis moins de séries, jamais une séance impossible."""

    selected = list(exercises)
    while len(selected) > 3 and strength_minutes(tuple(selected)) > available_minutes:
        selected.pop()
    while strength_minutes(tuple(selected)) > available_minutes:
        heaviest = max(range(len(selected)), key=lambda index: selected[index].sets)
        if selected[heaviest].sets > _MIN_SETS:
            selected[heaviest] = replace(selected[heaviest], sets=selected[heaviest].sets - 1)
        elif len(selected) > _MIN_EXERCISES:
            selected.pop()
        else:
            break
    return tuple(selected)


# Objectif du générateur selon la phase : renfo général, force, puis explosivité
# pour les jambes en spécifique ; en entretien (affûtage, récupération, reprise),
# renfo du coureur léger et sans sauts.
_GOAL_BY_LEVEL = {"general": "runner", "strength": "strength", "specific": "power", "maintenance": "runner"}


def _generated_exercises(
    stimulus: TrainingStimulus,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int,
) -> tuple[StrengthExercise, ...]:
    """Séance composée par le générateur ; vide hors d'une génération réelle (séances fixes)."""

    from opencoach.planning.sessions.exercises.catalog import EXERCISES
    from opencoach.planning.sessions.exercises.generator import MIN_MINUTES, GenerationRequest, generate_session
    from opencoach.planning.sessions.variant_preferences import current_preferences

    preferences = current_preferences()
    context = preferences.strength if preferences is not None else None
    if context is None or available_minutes < MIN_MINUTES:
        return ()
    level = _LEVEL_BY_PHASE.get(phase, "maintenance")
    if stimulus is TrainingStimulus.STRENGTH_CORE:
        zones = {"core": ("core",), "upper": ("upper",), "full": ("full",)}[core_session_focus(phase, phase_week_index)]
        goal = "runner" if level == "specific" else _GOAL_BY_LEVEL[level]
    else:
        zones = ("legs",)
        goal = _GOAL_BY_LEVEL[level]
    maintenance = level == "maintenance"
    session = generate_session(GenerationRequest(
        minutes=available_minutes,
        zones=zones,
        goal=goal,
        level=min(context.level, 2) if maintenance or phase is TrainingPhase.FOUNDATION else context.level,
        equipment=context.equipment,
        favorites=frozenset(item.name for item in EXERCISES if preferences.likes(item.name)),
        avoided=frozenset(item.name for item in EXERCISES if preferences.avoids(item.name)),
        sore_joints=context.sore_joints,
        recent=context.recent,
        mastered=frozenset() if maintenance else context.mastered,
        no_impact=maintenance,
        prefer_tags=context.prefer_tags,
        effort=min(context.effort, 0) if maintenance else context.effort,
        eased=context.eased,
        loads=context.loads,
        max_exercises=_MAX_EXERCISES,
        seed=phase_week_index,
    ))
    return session.exercises


def build_strength_exercises(
    *,
    stimulus: TrainingStimulus,
    phase: TrainingPhase,
    available_minutes: int,
    phase_week_index: int = 1,
) -> tuple[StrengthExercise, ...]:
    """Exercices adaptés à la phase, dosés pour tenir dans le temps disponible."""

    generated = _generated_exercises(stimulus, phase, available_minutes, phase_week_index)
    if generated:
        return generated
    library = (
        _CORE_LIBRARIES[core_session_focus(phase, phase_week_index)]
        if stimulus is TrainingStimulus.STRENGTH_CORE
        else _LOWER_BODY
    )
    level = _LEVEL_BY_PHASE.get(phase, "maintenance")
    # Exercices à éviter retirés (s'il en reste au moins 3).
    exercises = without_avoided(library[level], lambda exercise: exercise.name, minimum=3)

    # Rotation : on ne commence pas toujours par le même exercice.
    # Les exercices favoris sont toujours au programme, en premier ;
    # les autres tournent d'une semaine à l'autre.
    liked = [exercise for exercise in exercises if is_favorite(exercise.name)]
    others = [exercise for exercise in exercises if not is_favorite(exercise.name)]
    start = (phase_week_index - 1) % len(others) if others else 0
    rotated = [others[(start + offset) % len(others)] for offset in range(len(others))]
    selected = _fit((liked + rotated)[:_MAX_EXERCISES], available_minutes)

    # Progression : une série de plus à partir de la 3e semaine, si le
    # temps disponible le permet.
    if level != "maintenance" and phase_week_index >= 3:
        progressed = tuple(replace(exercise, sets=min(exercise.sets + 1, 4)) for exercise in selected)
        if strength_minutes(progressed) <= available_minutes:
            selected = progressed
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


_LISTED_EXERCISE = re.compile(r"\d+\)\s*(?P<name>[^;]+?)\s+(?P<sets>\d+)\s×\s(?P<reps>[^;]+)")


def parse_strength_exercises(description: str) -> tuple[StrengthExercise, ...]:
    """Relit les exercices d'une séance enregistrée (voir ``describe_strength_exercises``)."""

    _, found, rest = description.partition("Exercices :")
    if not found:
        return ()
    return tuple(
        StrengthExercise(name=match["name"], sets=int(match["sets"]), reps=match["reps"].strip())
        for match in _LISTED_EXERCISE.finditer(rest.partition(". ")[0].rstrip("."))
    )
