"""Séances de souplesse : facultatives, guidées, proposées les jours calmes.

Étirements tenus, sans matériel. Ils ne comptent ni dans la charge ni dans
le programme de la semaine : une proposition ignorée n'est pas une séance
manquée. Jamais un jour de grosse séance : un muscle étiré longtemps juste
avant un effort intense est moins réactif, et un muscle abîmé par une sortie
longue a surtout besoin de repos.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.planning.weekly.week_number import continuous_week_number

# Temps pour changer de position entre deux étirements.
CHANGE_SECONDS = 10
MAX_PER_WEEK = 2
_MIN_DAYS_BETWEEN = 2

_EASY_TYPES = frozenset({"easy", "aerobic_easy", "recovery", "strength_core"})
_IGNORED_TYPES = frozenset({"rest", "supplementary"})


@dataclass(frozen=True, slots=True)
class Stretch:
    name: str
    seconds: int
    how: str
    avoid: str
    sides: str | None = None  # « jambe », « côté » : tenu des deux côtés
    sets: int = 1

    @property
    def reps(self) -> str:
        return f"{self.seconds} s par {self.sides}" if self.sides else f"{self.seconds} s"

    @property
    def label(self) -> str:
        return f"{self.name} {self.sets} × {self.reps}" if self.sets > 1 else f"{self.name} {self.reps}"


@dataclass(frozen=True, slots=True)
class MobilityRoutine:
    key: str
    name: str
    focus: str
    stretches: tuple[Stretch, ...]
    # Temps entre deux étapes (changer de position, revenir en marchant).
    change: int = CHANGE_SECONDS

    @property
    def minutes(self) -> int:
        seconds = sum(
            (item.seconds + self.change) * item.sets * (2 if item.sides else 1)
            for item in self.stretches
        )
        return max(1, round(seconds / 60))


@dataclass(frozen=True, slots=True)
class MobilitySuggestion:
    day: date
    routine: str
    reason: str


_CALF = Stretch(
    "Mollet, jambe tendue", 30,
    "Mains contre un mur, une jambe loin derrière, tendue, talon au sol. Avance le bassin jusqu'à sentir le haut du mollet tirer.",
    "décoller le talon ou tourner le pied vers l'extérieur.", "jambe",
)
_SOLEUS = Stretch(
    "Mollet, genou plié", 30,
    "Même position, pied arrière plus près du mur. Plie le genou arrière en gardant le talon au sol : ça tire plus bas, près du tendon d'Achille.",
    "forcer si le tendon d'Achille est douloureux.", "jambe",
)
_HAMSTRING = Stretch(
    "Arrière de cuisse", 30,
    "Pose un talon devant toi, sur une marche ou au sol, jambe presque tendue. Penche le buste vers l'avant, dos plat, en reculant les fesses.",
    "arrondir le dos ou bloquer le genou.", "jambe",
)
_QUAD = Stretch(
    "Avant de cuisse", 30,
    "Debout, une main contre un mur. Attrape ta cheville et amène le talon vers la fesse, genoux côte à côte, bassin rentré.",
    "cambrer le bas du dos ou écarter le genou.", "jambe",
)
_HIP_FLEXOR = Stretch(
    "Avant de hanche, en fente", 40,
    "Un genou au sol sur un coussin, l'autre pied devant. Serre la fesse de la jambe arrière, puis avance doucement le bassin.",
    "cambrer : le bassin reste rentré.", "jambe",
)
_GLUTE = Stretch(
    "Fessier, sur le dos", 40,
    "Allongé sur le dos, pose une cheville sur le genou opposé, puis ramène la cuisse vers toi avec les deux mains.",
    "décoller la tête et crisper les épaules.", "jambe",
)
_ADDUCTOR = Stretch(
    "Intérieur de cuisse, assis", 40,
    "Assis, plantes de pieds l'une contre l'autre, dos droit. Laisse descendre les genoux, puis penche-toi un peu vers l'avant.",
    "appuyer sur les genoux ou donner des à-coups.",
)
_CHILD = Stretch(
    "Dos, position de l'enfant", 40,
    "À genoux, assieds-toi sur tes talons et allonge les bras loin devant, front vers le sol. Respire dans le dos.",
    "forcer si les genoux tirent : glisse un coussin sous les fesses.",
)
_TWIST = Stretch(
    "Rotation du dos, allongé", 30,
    "Sur le dos, bras en croix, laisse tomber les deux genoux pliés d'un côté et tourne la tête de l'autre.",
    "décoller l'épaule opposée pour descendre plus bas.", "côté",
)
_CHEST = Stretch(
    "Poitrine et épaule", 30,
    "Avant-bras contre un cadre de porte, coude à hauteur d'épaule. Tourne doucement le buste de l'autre côté.",
    "monter l'épaule vers l'oreille.", "côté",
)
_SIDE = Stretch(
    "Côté du buste, debout", 30,
    "Debout, un bras au-dessus de la tête, penche-toi du côté opposé en gardant les deux pieds bien à plat.",
    "te pencher vers l'avant.", "côté",
)
_LEGS_UP = Stretch(
    "Jambes contre le mur", 90,
    "Sur le dos, fesses près du mur, jambes posées à la verticale. Relâche tout et souffle lentement.",
    "tirer sur l'arrière des cuisses : éloigne-toi du mur si besoin.",
)
_ANKLE = Stretch(
    "Cheville, genou vers le mur", 30,
    "Un pied à quelques centimètres du mur, talon au sol. Avance le genou au-dessus des orteils jusqu'à toucher le mur, et tiens.",
    "laisser le talon se lever ou le genou partir vers l'intérieur.", "jambe",
)


# Équilibre facile (repris par la proprioception) : sans coussin ni saut.
BALANCE = Stretch(
    "Équilibre sur une jambe", 30,
    "Pieds nus, debout sur une jambe, genou d'appui très légèrement fléchi, regard fixé sur un point devant toi. "
    "Les orteils s'étalent au sol et la cheville corrige toute seule.",
    "verrouiller le genou ou poser l'autre pied dès que ça bouge : laisse la cheville travailler.",
    "jambe", 2,
)
TOE_RAISE = Stretch(
    "Montée sur pointe, une jambe", 30,
    "Sur une jambe, monte lentement sur la pointe du pied, tiens une seconde, redescends en trois secondes. "
    "Un doigt contre un mur si besoin, juste pour l'équilibre.",
    "laisser la cheville partir vers l'extérieur : le poids reste sur le gros orteil.",
    "jambe",
)
TIGHTROPE = Stretch(
    "Marche funambule", 40,
    "Marche lentement sur une ligne droite, le talon du pied avant collé aux orteils du pied arrière, bras ouverts. "
    "Fais demi-tour au bout et reviens.",
    "regarder tes pieds : regarde loin devant.",
)


def _twice(stretch: Stretch) -> Stretch:
    return Stretch(stretch.name, stretch.seconds, stretch.how, stretch.avoid, stretch.sides, 2)


ROUTINES: tuple[MobilityRoutine, ...] = (
    MobilityRoutine(
        "legs", "Souplesse jambes",
        "Mollets, cuisses et chevilles : ce qui tire le plus en course.",
        (_twice(_CALF), _SOLEUS, _HAMSTRING, _QUAD, _ANKLE),
    ),
    MobilityRoutine(
        "hips", "Souplesse hanches et dos",
        "Hanches, fessiers et bas du dos : pour une foulée plus libre, surtout en montée.",
        (_HIP_FLEXOR, _GLUTE, _ADDUCTOR, _TWIST, _CHILD),
    ),
    MobilityRoutine(
        "full", "Souplesse corps entier",
        "De la tête aux pieds, épaules et dos compris.",
        (_CALF, _HAMSTRING, _HIP_FLEXOR, _GLUTE, _SIDE, _CHEST, _CHILD),
    ),
    MobilityRoutine(
        "balance", "Souplesse et équilibre",
        "Étirements doux et équilibre facile, pieds nus : des chevilles qui encaissent mieux les sentiers.",
        (_CALF, _HAMSTRING, _HIP_FLEXOR, BALANCE, TOE_RAISE, TIGHTROPE),
    ),
    MobilityRoutine(
        "evening", "Détente",
        "Court et très doux, pour relâcher après une grosse journée.",
        (_GLUTE, _TWIST, _CHILD, _LEGS_UP),
    ),
)
_BY_KEY = {routine.key: routine for routine in ROUTINES}
# « Souplesse et équilibre » revient chaque semaine, les autres tournent.
_ROTATION = ("balance", "legs", "balance", "hips", "balance", "full")


def mobility_routine(key: str) -> MobilityRoutine | None:
    return _BY_KEY.get(key)


def suggest_mobility(
    *,
    monday: date,
    today: date,
    session_types: Mapping[date, Iterable[str]],
    race_dates: Iterable[date] = (),
    blocked: Iterable[date] = (),
    done: Iterable[date] = (),
    preferences: Mapping[str, str] | None = None,
) -> tuple[MobilitySuggestion, ...]:
    """Au plus deux propositions dans la semaine, à partir d'aujourd'hui.

    Les jours passés ne comptent pas : rien à rattraper. ``done`` : jours où
    une séance de souplesse a été faite.
    """

    preferences = preferences or {}
    allowed = [
        routine.key for routine in ROUTINES if preferences.get(routine.name) != "avoid"
    ]
    if not allowed:
        return ()

    races, stopped = set(race_dates), set(blocked)
    week = [monday + timedelta(days=offset) for offset in range(7)]
    types = {day: set(session_types.get(day, ())) - _IGNORED_TYPES for day in week}
    types[monday - timedelta(days=1)] = set(session_types.get(monday - timedelta(days=1), ()))

    def quiet(day: date) -> bool:
        # Ni la veille, ni le jour, ni le lendemain d'une course.
        near_race = any(abs((day - race).days) <= 1 for race in races)
        return day not in stopped and not near_race and types[day] <= _EASY_TYPES

    done_days = [day for day in done if monday - timedelta(days=_MIN_DAYS_BETWEEN) < day]
    already = sum(monday <= day for day in done_days)
    chosen: list[date] = []

    def spaced(day: date) -> bool:
        return all(abs((day - other).days) >= _MIN_DAYS_BETWEEN for other in (*chosen, *done_days))

    # D'abord les jours sans séance, puis les jours de footing facile. Les
    # jours passés sont choisis aussi, puis retirés : une proposition ignorée
    # n'est pas reportée sur les jours suivants.
    for day in sorted(
        (day for day in week if quiet(day)), key=lambda item: (bool(types[item]), item)
    ):
        if already + len(chosen) >= MAX_PER_WEEK:
            break
        if spaced(day):
            chosen.append(day)

    suggestions = []
    for position, day in enumerate(sorted(chosen), start=already):
        if day < today:
            continue
        after_long = "long_endurance" in types.get(day - timedelta(days=1), set())
        key = _pick(allowed, preferences, day, position, after_long=after_long)
        suggestions.append(MobilitySuggestion(day, key, _reason(types[day], after_long)))
    return tuple(suggestions)


def _pick(
    allowed: list[str],
    preferences: Mapping[str, str],
    day: date,
    position: int,
    *,
    after_long: bool,
) -> str:
    if after_long and "evening" in allowed:
        return "evening"
    rotation = [key for key in _ROTATION if key in allowed] or allowed
    # Les favoris reviennent deux fois plus souvent.
    rotation = rotation + [
        key for key in rotation if preferences.get(_BY_KEY[key].name) == "favorite"
    ]
    return rotation[(continuous_week_number(day) * MAX_PER_WEEK + position) % len(rotation)]


def _reason(types: set[str], after_long: bool) -> str:
    if after_long:
        return "Lendemain de sortie longue : quelque chose de doux, sans forcer."
    if types:
        return "Journée facile : à faire après ta séance ou le soir."
    return "Pas de séance ce jour-là : bon moment pour t'assouplir."
