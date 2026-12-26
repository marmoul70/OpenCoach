"""Générateur de séances de renforcement et de musculation.

À partir d'une demande (durée, zones du corps, objectif, niveau, matériel), le
générateur remplit une séance case par case : chaque zone a sa suite de
mouvements (squat, charnière de hanche, poussée, tirage, gainage…), et chaque
case reçoit le meilleur exercice du catalogue selon le niveau, le matériel, les
favoris et les exercices à éviter, les gênes signalées, ce qui a déjà été fait
récemment et l'équilibre des muscles. Une graine départage des exercices
proches : « Autre version » donne une autre séance du même genre.

Règles pures et déterministes : aucun appel à un modèle de langage.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field, replace

from opencoach.planning.sessions.exercises.catalog import CATALOG, EXERCISES, Exercise
from opencoach.planning.sessions.prescription.strength import StrengthExercise, strength_minutes

ZONES: dict[str, str] = {
    "full": "Corps entier",
    "legs": "Jambes",
    "upper": "Haut du corps",
    "core": "Abdos et gainage",
}

GOALS: dict[str, str] = {
    "runner": "Renfo du coureur",
    "strength": "Force",
    "endurance": "Endurance musculaire",
    "power": "Explosivité",
}

MIN_MINUTES = 15
MAX_MINUTES = 75
MIN_EXERCISES = 3
MAX_EXERCISES = 8

# Suite des mouvements de chaque zone, du plus important au complément.
_ZONE_SLOTS: dict[str, tuple[str, ...]] = {
    "full": ("squat", "push", "hinge", "pull", "lunge", "core_front", "glute", "core_side", "shoulder", "calf"),
    "legs": ("squat", "hinge", "lunge", "glute", "calf", "plyo", "lunge", "squat"),
    "upper": ("push", "pull", "shoulder", "arms", "push", "pull", "arms", "shoulder"),
    "core": ("core_front", "core_side", "core_back", "core_front", "core_side", "core_back"),
}

# Doses par objectif : séries et répétitions (ou secondes tenues) selon le niveau.
_SETS = {"runner": 3, "strength": 4, "endurance": 3, "power": 4}
_REPS = {"runner": 10, "strength": 6, "endurance": 15, "power": 5}
_HOLD_SECONDS = {1: 20, 2: 30, 3: 45}
_DISTANCE_METERS = {1: 15, 2: 20, 3: 25}
RECENT_PENALTY = 8.0
_CORE = ("core_front", "core_side", "core_back")


@dataclass(frozen=True, slots=True)
class GenerationRequest:
    minutes: int = 30
    zones: tuple[str, ...] = ("full",)
    goal: str = "runner"
    level: int = 2
    equipment: frozenset[str] = frozenset()
    favorites: frozenset[str] = frozenset()
    avoided: frozenset[str] = frozenset()
    # Articulations où l'athlète signale une gêne : les exercices qui les sollicitent sont écartés.
    sore_joints: frozenset[str] = frozenset()
    # Exercices faits ces dernières semaines, ou de la version précédente : moins prioritaires, pour varier.
    recent: frozenset[str] = frozenset()
    # Pas de sauts (lendemain d'une grosse séance, reprise…).
    no_impact: bool = False
    seed: int = 0
    # Étiquettes du catalogue à favoriser (excentrique avant une course qui descend…).
    prefer_tags: frozenset[str] = frozenset()
    # Exercices faits au moins deux fois récemment : remplacés par leur version plus dure.
    mastered: frozenset[str] = frozenset()
    max_exercises: int = MAX_EXERCISES


@dataclass(frozen=True, slots=True)
class GeneratedSession:
    title: str
    exercises: tuple[StrengthExercise, ...]
    minutes: int
    request: GenerationRequest = field(repr=False)


# Zones de gêne du Ressenti → articulations du catalogue.
_AREA_JOINTS = {
    "knee": "knee", "thigh": "knee",
    "ankle": "ankle", "achilles": "ankle", "foot": "ankle", "calf": "ankle", "shin": "ankle",
    "hip": "hip", "groin": "hip",
    "back": "back", "lower_back": "back",
    "shoulder": "shoulder", "neck": "shoulder",
}


def sore_joints_from_areas(areas: list[str]) -> frozenset[str]:
    """Articulations à épargner d'après les zones de gêne signalées."""

    return frozenset(_AREA_JOINTS[area] for area in areas if area in _AREA_JOINTS)


def clean_request(request: GenerationRequest) -> GenerationRequest:
    """Demande ramenée dans des bornes sûres (valeurs inconnues remplacées)."""

    zones = tuple(dict.fromkeys(zone for zone in request.zones if zone in ZONES)) or ("full",)
    if "full" in zones:
        zones = ("full",)
    return replace(
        request,
        minutes=max(MIN_MINUTES, min(MAX_MINUTES, int(request.minutes))),
        zones=zones,
        goal=request.goal if request.goal in GOALS else "runner",
        level=max(1, min(3, int(request.level))),
        max_exercises=max(MIN_EXERCISES, min(MAX_EXERCISES, int(request.max_exercises))),
    )


def _slots(zones: tuple[str, ...]) -> list[str]:
    """Cases de la séance : les suites des zones entremêlées, le gainage à la fin."""

    lists = [list(_ZONE_SLOTS[zone]) for zone in zones if zone != "core"]
    slots: list[str] = []
    while any(lists):
        for items in lists:
            if items:
                slots.append(items.pop(0))
    if "core" in zones:
        core = list(_ZONE_SLOTS["core"])
        if not slots:
            return core
        # Avec une autre zone : une case de gainage toutes les deux cases (rangée à la fin ensuite).
        mixed: list[str] = []
        for index, pattern in enumerate(slots, start=1):
            mixed.append(pattern)
            if index % 2 == 0 and core:
                mixed.append(core.pop(0))
        return mixed
    return slots


def allowed(exercise: Exercise, request: GenerationRequest) -> bool:
    """Exercice possible pour cette demande (niveau, matériel, gênes, à éviter)."""

    if exercise.name in request.avoided or exercise.level > request.level:
        return False
    if not exercise.available_with(request.equipment):
        return False
    if request.sore_joints & set(exercise.joints):
        return False
    if exercise.impact and (request.no_impact or (request.level == 1 and exercise.pattern == "plyo")):
        return False
    return exercise.pattern != "cardio"


def _score(exercise: Exercise, request: GenerationRequest, muscle_use: dict[str, float], rng: random.Random) -> float:
    score = 3.0 - 1.5 * (request.level - exercise.level)
    if exercise.name in request.favorites:
        score += 2.5
    # Déjà fait ou déjà proposé : ne revient que s'il n'y a pas d'autre choix pour ce mouvement.
    if exercise.name in request.recent:
        score -= RECENT_PENALTY
    goal = request.goal
    if goal == "runner":
        score += len({"trail", "stability", "eccentric"} & set(exercise.tags)) + (0.5 if exercise.unilateral else 0)
    elif goal == "strength":
        score += (1.5 if exercise.equipment else 0) + 0.5 * exercise.level - (2.0 if exercise.impact else 0)
    elif goal == "endurance":
        score -= 1.0 if exercise.impact else 0
    elif goal == "power":
        score += 3.0 if "plyometric" in exercise.tags else 0
    # Équilibre : un muscle déjà très sollicité rend l'exercice moins prioritaire.
    score += 1.5 * len(request.prefer_tags & set(exercise.tags))
    score -= 0.8 * sum(muscle_use.get(muscle, 0) * weight for muscle, weight in exercise.muscles.items())
    return score + rng.uniform(0, 3.0)


def _candidates(pattern: str, request: GenerationRequest, chosen: set[str]) -> list[Exercise]:
    found = [
        exercise for exercise in EXERCISES
        if (exercise.pattern == pattern or (pattern in exercise.combo and request.zones == ("full",)))
        and exercise.name not in chosen and allowed(exercise, request)
    ]
    # Explosivité : les cases squat et fente acceptent aussi les sauts.
    if request.goal == "power" and pattern in ("squat", "lunge"):
        found += [e for e in EXERCISES if e.pattern == "plyo" and e.name not in chosen and allowed(e, request)]
    return found


def dose_for(exercise: Exercise, request: GenerationRequest) -> StrengthExercise:
    """Séries et répétitions selon l'objectif et le niveau."""

    sets = _SETS[request.goal] - (1 if request.level == 1 and request.goal != "endurance" else 0)
    if exercise.dose == "time":
        hold = _HOLD_SECONDS[request.level] + (15 if request.goal == "endurance" else 0)
        reps = f"{hold} s" + (" par côté" if exercise.pattern == "core_side" else "")
    elif exercise.dose == "distance":
        reps = f"{_DISTANCE_METERS[request.level]} m"
    else:
        count = _REPS[request.goal]
        if exercise.impact and request.goal != "power":
            count = min(count, 8)
        if exercise.pattern in _CORE and request.goal == "strength":
            count = 10
        side = " par jambe" if exercise.pattern in ("squat", "lunge", "hinge", "glute", "plyo", "calf") else " par côté"
        reps = f"{count}{side if exercise.unilateral else ''}"
    return StrengthExercise(name=exercise.name, sets=max(2, sets), reps=reps)


def _fit(exercises: list[StrengthExercise], minutes: int) -> list[StrengthExercise]:
    """Retire des séries, puis des exercices, jusqu'à tenir dans le temps donné."""

    fitted = list(exercises)
    while strength_minutes(tuple(fitted)) > minutes:
        heaviest = max(range(len(fitted)), key=lambda index: fitted[index].sets)
        if fitted[heaviest].sets > 2:
            fitted[heaviest] = replace(fitted[heaviest], sets=fitted[heaviest].sets - 1)
        elif len(fitted) > MIN_EXERCISES:
            fitted.pop()
        else:
            break
    return fitted


_SHORT_ZONES = {"full": "Corps entier", "legs": "Jambes", "upper": "Haut du corps", "core": "Abdos"}


def session_title(request: GenerationRequest) -> str:
    zones = " + ".join(_SHORT_ZONES[zone] for zone in request.zones)
    return f"{zones} · {GOALS[request.goal].lower()}"


def _progressed(exercise: Exercise, request: GenerationRequest, chosen: set[str]) -> Exercise:
    """Exercice déjà maîtrisé (fait deux fois) : sa version plus dure, si l'athlète peut la faire."""

    if exercise.name not in request.mastered or not exercise.harder:
        return exercise
    harder = CATALOG.get(exercise.harder)
    # Un niveau au-dessus est permis : c'est la progression.
    if harder is None or harder.name in chosen or not allowed(harder, replace(request, level=min(3, request.level + 1))):
        return exercise
    return harder


def generate_session(request: GenerationRequest) -> GeneratedSession:
    """Une séance qui tient dans la durée demandée, avec ce que l'athlète a."""

    request = clean_request(request)
    rng = random.Random(f"{request.seed}|{request.goal}|{'+'.join(request.zones)}|{request.level}")
    chosen: list[StrengthExercise] = []
    names: set[str] = set()
    muscle_use: dict[str, float] = {}
    for pattern in _slots(request.zones) * 2:
        if len(chosen) >= request.max_exercises:
            break
        candidates = _candidates(pattern, request, names)
        if not candidates:
            continue
        best = _progressed(max(candidates, key=lambda exercise: _score(exercise, request, muscle_use, rng)), request, names)
        trial = [*chosen, dose_for(best, request)]
        if len(chosen) >= MIN_EXERCISES and strength_minutes(tuple(trial)) > request.minutes:
            break
        chosen = trial
        names.add(best.name)
        for muscle, weight in best.muscles.items():
            muscle_use[muscle] = muscle_use.get(muscle, 0) + weight
    # Le gainage se fait en fin de séance, une fois les gros mouvements passés.
    ordered = sorted(chosen, key=lambda item: CATALOG[item.name].pattern in _CORE)
    exercises = tuple(_fit(ordered, request.minutes))
    return GeneratedSession(
        title=session_title(request),
        exercises=exercises,
        minutes=round(strength_minutes(exercises)),
        request=request,
    )


def alternatives(name: str, request: GenerationRequest, session_names: set[str], count: int = 3) -> list[StrengthExercise]:
    """Autres exercices du même mouvement pour remplacer `name`, dosés pareil."""

    request = clean_request(request)
    current = CATALOG.get(name)
    if current is None:
        return []
    rng = random.Random(f"{request.seed}|{name}")
    pool = [
        exercise for exercise in EXERCISES
        if exercise.name != name and exercise.name not in session_names
        and (exercise.pattern == current.pattern or current.pattern in exercise.combo)
        and allowed(exercise, request)
    ]
    ranked = sorted(pool, key=lambda exercise: _score(exercise, request, {}, rng), reverse=True)
    return [dose_for(exercise, request) for exercise in ranked[:count]]
