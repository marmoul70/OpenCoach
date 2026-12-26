"""Catalogue des exercices de renforcement, musculation et HIIT.

Une fiche par exercice, rangée une seule fois ici : mouvement, muscles
sollicités, matériel, niveau, versions plus facile et plus dure, zones du corps
qui travaillent (pour écarter un exercice quand l'athlète signale une gêne) et
intérêt pour le coureur. Le nom est la clé partagée avec la fiche d'exécution
(`exercise_guide.py`), la consigne de souffle (`coaching/breathing.py`) et le
dessin de l'écran (`modules/exercises/drawings.ts`).

Règles pures, sans appel à un modèle de langage : c'est la matière première du
générateur de séances.
"""

from __future__ import annotations

from dataclasses import dataclass, field

# Mouvements : le générateur remplit une séance case par case.
PATTERNS: dict[str, str] = {
    "squat": "Squat",
    "lunge": "Fente",
    "hinge": "Charnière de hanche",
    "glute": "Pont et fessiers",
    "calf": "Mollets",
    "plyo": "Sauts",
    "push": "Poussée",
    "pull": "Tirage",
    "shoulder": "Épaules",
    "arms": "Bras",
    "core_front": "Gainage ventral",
    "core_side": "Gainage latéral et rotation",
    "core_back": "Lombaires",
    "cardio": "Cardio",
    "combo": "Mouvement complet",
}

MUSCLES: dict[str, str] = {
    "pecs": "Pectoraux",
    "epaules": "Épaules",
    "biceps": "Biceps",
    "triceps": "Triceps",
    "avantBras": "Avant-bras",
    "abdos": "Abdominaux",
    "obliques": "Obliques",
    "dos": "Dos",
    "trapezes": "Trapèzes",
    "lombaires": "Lombaires",
    "fessiers": "Fessiers",
    "quadriceps": "Quadriceps",
    "ischios": "Ischios",
    "mollets": "Mollets",
}

# Matériel : un exercice sans matériel se fait partout ; sinon il faut l'un des
# objets cités. « Salle » donne accès à tout. Une chaise, une marche ou une
# table ne comptent pas : tout le monde en a une.
EQUIPMENT: dict[str, str] = {
    "band": "Élastique",
    "dumbbell": "Haltères",
    "kettlebell": "Kettlebell",
    "bar": "Barre de traction",
    "home": "Charge maison (pack d'eau, sac à dos)",
    "gym": "Salle de sport",
}

# Résistance d'un élastique, de la plus douce à la plus dure.
BAND_LEVELS: dict[str, str] = {"light": "léger", "medium": "moyen", "strong": "fort", "extra": "très fort"}


@dataclass(frozen=True, slots=True)
class LoadItem:
    """Un objet de renfo avec sa charge : haltères de 8 kg, élastique fort…"""

    kind: str  # dumbbell, kettlebell ou band (clés de EQUIPMENT)
    rank: float  # kilos, ou rang de résistance pour un élastique
    label: str  # « les haltères de 8 kg », « l'élastique fort »


def load_item(kind: str, load_kg: float | None, band_level: str | None) -> LoadItem | None:
    """Objet du Matériel → charge utilisable par le coach (None sans poids ni résistance)."""
    if kind == "band" and band_level in BAND_LEVELS:
        return LoadItem("band", float(list(BAND_LEVELS).index(band_level)), f"l'élastique {BAND_LEVELS[band_level]}")
    if kind in ("dumbbell", "kettlebell") and load_kg and load_kg > 0:
        kilos = f"{load_kg:g}".replace(".", ",")
        return LoadItem(kind, float(load_kg), f"les haltères de {kilos} kg" if kind == "dumbbell" else f"la kettlebell de {kilos} kg")
    return None


# « Charge maison » ne se coche pas : sans haltères ni kettlebell, un exercice chargé se fait
# d'office avec un pack d'eau ou un sac à dos, et sa version sans charge reste proposée.
OWNABLE_EQUIPMENT: dict[str, str] = {key: label for key, label in EQUIPMENT.items() if key != "home"}

JOINTS: dict[str, str] = {
    "knee": "Genou",
    "ankle": "Cheville",
    "hip": "Hanche",
    "back": "Dos",
    "shoulder": "Épaule",
    "wrist": "Poignet",
}

TAGS: dict[str, str] = {
    "eccentric": "Excentrique (descentes)",
    "plyometric": "Pliométrie",
    "stability": "Stabilité",
    "trail": "Gestuelle trail",
}

LEVELS = {1: "Débutant", 2: "Intermédiaire", 3: "Confirmé"}


@dataclass(frozen=True, slots=True)
class Exercise:
    name: str
    pattern: str
    muscles: dict[str, float]
    level: int
    equipment: tuple[str, ...] = ()
    unilateral: bool = False
    impact: bool = False
    joints: tuple[str, ...] = ()
    easier: str | None = None
    harder: str | None = None
    dose: str = "reps"  # reps, time ou distance
    tags: tuple[str, ...] = ()
    combo: tuple[str, ...] = field(default=())  # autres mouvements travaillés

    @property
    def primary_muscles(self) -> tuple[str, ...]:
        return tuple(muscle for muscle, weight in self.muscles.items() if weight >= 1)

    def available_with(self, owned: frozenset[str]) -> bool:
        """Faisable avec ce matériel (vide = rien à la maison)."""
        if not self.equipment or "gym" in owned or "home" in self.equipment:
            return True
        return any(item in owned for item in self.equipment)

    def home_load(self, owned: frozenset[str]) -> str | None:
        """Charge à prendre à la maison quand l'athlète n'a ni haltères ni kettlebell (sinon None)."""
        if "home" not in self.equipment or "gym" in owned:
            return None
        if any(item in owned for item in self.equipment if item != "home"):
            return None
        return HOME_LOADS.get(self.name, "un pack de 6 bouteilles d'eau")


def _e(name: str, pattern: str, muscles: dict[str, float], level: int, **extra) -> Exercise:
    return Exercise(name=name, pattern=pattern, muscles=muscles, level=level, **extra)


# Autres noms sous lesquels on cherche un exercice (Bibliothèque, ajout d'un exercice).
ALIASES: dict[str, tuple[str, ...]] = {
    "Squat bulgare": ("fente bulgare", "split squat bulgare", "bulgarian split squat"),
    "Squat bulgare chargé": ("fente bulgare chargée", "split squat bulgare", "bulgarian split squat"),
    "Tractions": ("traction", "pull-up", "chin-up", "barre de traction"),
    "Tractions négatives": ("traction excentrique", "pull-up négatif", "barre de traction"),
    "Rowing inversé sous une table": ("traction australienne", "inverted row"),
    "Fentes arrière": ("reverse lunge",),
    "Fentes marchées chargées": ("walking lunge",),
    "Soulevé de terre unipodal": ("rdl une jambe", "single leg deadlift"),
    "Hip thrust": ("relevé de bassin",),
    "Nordic hamstring (ischios)": ("nordic curl",),
    "Pompes": ("push-up",),
    "Mountain climbers": ("grimpeur",),
}


_SQUAT = {"quadriceps": 1, "fessiers": 0.8, "ischios": 0.3}
_LUNGE = {"quadriceps": 1, "fessiers": 0.9, "ischios": 0.4}
_HINGE = {"ischios": 1, "fessiers": 0.8, "lombaires": 0.6}
_GLUTE = {"fessiers": 1, "ischios": 0.6}
_PLYO = {"quadriceps": 1, "fessiers": 0.8, "mollets": 0.6}
_PUSH = {"pecs": 1, "triceps": 0.6, "epaules": 0.5, "abdos": 0.3}
_PULL = {"dos": 1, "biceps": 0.5, "trapezes": 0.5}
_CORE = {"abdos": 1, "epaules": 0.3, "lombaires": 0.3}
_SIDE = {"obliques": 1, "abdos": 0.5, "epaules": 0.3}
# Une charge tenue : haltères, kettlebell, ou à la maison un pack d'eau, des bidons, un sac à dos chargé.
_LOAD = ("dumbbell", "kettlebell", "home")

EXERCISES: tuple[Exercise, ...] = (
    # Squat
    _e("Squat au poids du corps", "squat", _SQUAT, 1, joints=("knee",), easier="Assis-debout sur chaise",
       harder="Squat gobelet"),
    _e("Squat gobelet", "squat", _SQUAT, 2, equipment=_LOAD, joints=("knee",),
       easier="Squat au poids du corps", harder="Squat bulgare chargé"),
    _e("Squat sumo chargé", "squat", {"quadriceps": 1, "fessiers": 1, "ischios": 0.3}, 2, equipment=_LOAD,
       joints=("knee", "hip"), easier="Squat au poids du corps"),
    _e("Squat bulgare chargé", "squat", _LUNGE, 3, equipment=_LOAD, unilateral=True,
       joints=("knee",), easier="Squat bulgare", tags=("stability",)),
    _e("Squat pulsé", "squat", _SQUAT, 1, joints=("knee",), easier="Squat au poids du corps", harder="Squat gobelet"),
    _e("Chaise isométrique", "squat", {"quadriceps": 1, "fessiers": 0.4}, 1, joints=("knee",), dose="time",
       harder="Descente de marche excentrique (step-down)", tags=("eccentric",)),
    _e("Assis-debout sur chaise", "squat", _SQUAT, 1, joints=("knee",), harder="Squat au poids du corps"),
    _e("Squat élastique", "squat", _SQUAT, 1, equipment=("band",), joints=("knee",),
       easier="Squat au poids du corps", harder="Squat gobelet"),
    _e("Squat bulgare", "squat", _LUNGE, 2, unilateral=True, joints=("knee",), easier="Fentes arrière",
       harder="Squat bulgare chargé", tags=("stability",)),
    _e("Pistol assisté sur chaise", "squat", {"quadriceps": 1, "fessiers": 0.9, "mollets": 0.3}, 3, unilateral=True,
       joints=("knee",), easier="Squat bulgare", tags=("stability", "eccentric")),
    _e("Reverse Nordic (quadriceps)", "squat", {"quadriceps": 1, "abdos": 0.3}, 3, joints=("knee",),
       easier="Chaise isométrique", tags=("eccentric",)),
    # Fente
    _e("Squat cosaque", "lunge", {"quadriceps": 1, "fessiers": 0.9, "ischios": 0.4}, 2, unilateral=True,
       joints=("knee", "hip"), easier="Fentes latérales", tags=("stability", "trail")),
    _e("Fente arrière avec montée de genou", "lunge", {"quadriceps": 1, "fessiers": 1, "mollets": 0.3}, 2,
       unilateral=True, joints=("knee",), easier="Fentes arrière", harder="Fentes sautées", tags=("stability", "trail")),
    _e("Fente isométrique", "lunge", {"quadriceps": 1, "fessiers": 0.6}, 1, unilateral=True, joints=("knee",),
       dose="time", harder="Fentes arrière"),
    _e("Fentes arrière", "lunge", _LUNGE, 1, unilateral=True, joints=("knee",), harder="Fentes marchées chargées"),
    _e("Fente avant", "lunge", _LUNGE, 1, unilateral=True, joints=("knee",), easier="Fentes arrière",
       harder="Fentes sautées"),
    _e("Fentes latérales", "lunge", {"quadriceps": 1, "fessiers": 0.9, "ischios": 0.3}, 1, unilateral=True,
       joints=("knee", "hip"), tags=("stability", "trail")),
    _e("Fentes marchées lentes (excentrique)", "lunge", _LUNGE, 2, unilateral=True, joints=("knee",),
       easier="Fentes arrière", harder="Fentes marchées chargées", tags=("eccentric",)),
    _e("Fentes marchées chargées", "lunge", _LUNGE, 2, equipment=_LOAD, unilateral=True, joints=("knee",),
       easier="Fentes arrière", harder="Squat bulgare chargé"),
    _e("Montées sur banc (step-up)", "lunge", _LUNGE, 1, unilateral=True, joints=("knee",),
       harder="Step-up chargé", tags=("trail",)),
    _e("Step-up chargé", "lunge", _LUNGE, 2, equipment=_LOAD, unilateral=True, joints=("knee",),
       easier="Montées sur banc (step-up)", tags=("trail",)),
    _e("Descente de marche excentrique (step-down)", "lunge", {"quadriceps": 1, "fessiers": 0.4}, 2,
       unilateral=True, joints=("knee",), easier="Chaise isométrique",
       tags=("eccentric", "trail")),
    # Charnière de hanche
    _e("Soulevé de terre roumain", "hinge", _HINGE, 2, equipment=_LOAD, joints=("back",),
       harder="Soulevé de terre roumain unipodal"),
    _e("Good morning", "hinge", _HINGE, 1, joints=("back",), harder="Soulevé de terre unipodal"),
    _e("Soulevé de terre unipodal", "hinge", _HINGE, 2, unilateral=True, joints=("back",),
       easier="Good morning", harder="Soulevé de terre roumain unipodal", tags=("stability",)),
    _e("Soulevé de terre roumain unipodal", "hinge", _HINGE, 3, equipment=_LOAD, unilateral=True, joints=("back",),
       easier="Soulevé de terre unipodal", tags=("stability",)),
    _e("Nordic hamstring (ischios)", "hinge", {"ischios": 1}, 3, joints=("knee",), easier="Pont fessier unipodal",
       tags=("eccentric",)),
    _e("Kettlebell swing", "hinge", {"fessiers": 1, "ischios": 0.8, "lombaires": 0.5, "epaules": 0.3}, 2,
       equipment=("kettlebell", "dumbbell"), joints=("back",)),
    _e("Leg curl glissé (serviette)", "hinge", {"ischios": 1, "fessiers": 0.5}, 2, joints=("knee",),
       easier="Pont fessier", harder="Nordic hamstring (ischios)", tags=("eccentric",)),
    # Pont et fessiers
    _e("Pont fessier élastique", "glute", {"fessiers": 1, "ischios": 0.5}, 1, equipment=("band",),
       easier="Pont fessier", harder="Hip thrust"),
    _e("Abduction couchée", "glute", {"fessiers": 1}, 1, unilateral=True, harder="Marche latérale à l'élastique",
       tags=("stability",)),
    _e("Coquillage (clamshell)", "glute", {"fessiers": 1}, 1, unilateral=True, harder="Marche latérale à l'élastique",
       tags=("stability",)),
    _e("Marche latérale à l'élastique", "glute", {"fessiers": 1, "quadriceps": 0.3}, 1, equipment=("band",),
       easier="Abduction couchée", tags=("stability", "trail")),
    _e("Pont fessier", "glute", _GLUTE, 1, harder="Pont fessier unipodal"),
    _e("Pont fessier unipodal", "glute", _GLUTE, 2, unilateral=True, easier="Pont fessier", harder="Hip thrust unipodal"),
    _e("Pont fessier tenu", "glute", _GLUTE, 1, dose="time", harder="Pont fessier unipodal"),
    _e("Ruade à quatre pattes", "glute", {"fessiers": 1, "ischios": 0.4, "lombaires": 0.2}, 1, unilateral=True,
       harder="Pont fessier unipodal"),
    _e("Hip thrust", "glute", _GLUTE, 2, easier="Pont fessier", harder="Hip thrust unipodal"),
    _e("Hip thrust unipodal", "glute", _GLUTE, 3, unilateral=True, easier="Hip thrust",
       tags=("stability",)),
    # Mollets
    _e("Mollets sur marche", "calf", {"mollets": 1}, 1, joints=("ankle",),
       harder="Mollets excentriques sur marche"),
    _e("Mollets excentriques sur marche", "calf", {"mollets": 1}, 2, joints=("ankle",),
       easier="Mollets sur marche", harder="Mollets lestés", tags=("eccentric", "trail")),
    _e("Mollets sur une jambe", "calf", {"mollets": 1}, 2, unilateral=True, joints=("ankle",),
       easier="Mollets sur marche", tags=("trail",)),
    _e("Mollets lestés", "calf", {"mollets": 1}, 2, equipment=_LOAD, joints=("ankle",),
       easier="Mollets sur marche"),
    _e("Mollets assis lestés (soléaire)", "calf", {"mollets": 1}, 1, equipment=_LOAD, joints=("ankle",),
       harder="Mollets lestés"),
    # Sauts
    _e("Squats sautés", "plyo", _PLYO, 2, impact=True, joints=("knee", "ankle"), easier="Squat au poids du corps",
       tags=("plyometric",)),
    _e("Fentes sautées", "plyo", _PLYO, 3, impact=True, unilateral=True, joints=("knee", "ankle"),
       easier="Fente avant", tags=("plyometric",)),
    _e("Bonds alternés", "plyo", _PLYO, 3, impact=True, unilateral=True, joints=("knee", "ankle"), dose="distance",
       easier="Montées de genoux", tags=("plyometric", "trail")),
    _e("Sauts sur un pied", "plyo", _PLYO, 3, impact=True, unilateral=True, joints=("ankle", "knee"),
       easier="Pogo jumps", tags=("plyometric", "stability")),
    _e("Pogo jumps", "plyo", {"mollets": 1, "quadriceps": 0.3}, 2, impact=True, joints=("ankle",),
       harder="Sauts sur un pied", tags=("plyometric",)),
    _e("Patineur", "plyo", {"fessiers": 1, "quadriceps": 0.8, "mollets": 0.5}, 2, impact=True, unilateral=True,
       joints=("knee", "ankle"), easier="Fentes latérales", tags=("plyometric", "stability", "trail")),
    # Poussée
    _e("Pompes (sur les genoux si besoin)", "push", _PUSH, 1, joints=("wrist", "shoulder"), harder="Pompes"),
    _e("Pompes inclinées", "push", _PUSH, 1, joints=("wrist", "shoulder"), harder="Pompes"),
    _e("Pompes", "push", _PUSH, 2, joints=("wrist", "shoulder"), easier="Pompes (sur les genoux si besoin)",
       harder="Pompes déclinées"),
    _e("Pompes serrées", "push", {"triceps": 1, "pecs": 0.6, "epaules": 0.4, "abdos": 0.3}, 2,
       joints=("wrist", "shoulder"), easier="Pompes (sur les genoux si besoin)"),
    _e("Pompes déclinées", "push", _PUSH, 3, joints=("wrist", "shoulder"), easier="Pompes",
       harder="Pompes explosives"),
    _e("Pompes explosives", "push", _PUSH, 3, impact=True, joints=("wrist", "shoulder"), easier="Pompes",
       tags=("plyometric",)),
    _e("Développé couché au sol", "push", {"pecs": 1, "triceps": 0.6, "epaules": 0.4}, 2, equipment=_LOAD,
       joints=("shoulder",), easier="Pompes (sur les genoux si besoin)"),
    _e("Écarté au sol", "push", {"pecs": 1, "epaules": 0.4}, 2, equipment=("dumbbell",), joints=("shoulder",)),
    _e("Développé élastique debout", "push", {"pecs": 1, "triceps": 0.5, "epaules": 0.4}, 1, equipment=("band",),
       joints=("shoulder",), harder="Pompes"),
    _e("Dips sur chaise", "push", {"triceps": 1, "pecs": 0.5, "epaules": 0.4}, 1,
       joints=("shoulder", "wrist"), harder="Dips"),
    _e("Dips", "push", {"triceps": 1, "pecs": 0.5, "epaules": 0.4}, 3, equipment=("bar", "gym"),
       joints=("shoulder",), easier="Dips sur chaise"),
    # Tirage
    _e("Rowing élastique", "pull", _PULL, 1, equipment=("band",), harder="Rowing haltère unilatéral"),
    _e("Tirage élastique buste penché", "pull", _PULL, 1, equipment=("band",), joints=("back",)),
    _e("Tirage bâtons à l'élastique (gestuelle trail)", "pull", {"dos": 1, "triceps": 0.5, "epaules": 0.4}, 1,
       equipment=("band",), tags=("trail",)),
    _e("Rowing haltère unilatéral", "pull", _PULL, 2, equipment=_LOAD, unilateral=True, joints=("back",),
       easier="Rowing élastique"),
    _e("Rowing inversé sous une table", "pull", _PULL, 2, easier="Rowing élastique"),
    _e("Rowing renegade (planche + rowing)", "pull", {"dos": 1, "abdos": 0.8, "biceps": 0.4, "epaules": 0.4}, 3,
       equipment=("dumbbell",), joints=("wrist", "shoulder"), easier="Rowing haltère unilatéral"),
    _e("Y-T-W au sol (dos)", "pull", {"trapezes": 1, "dos": 0.6, "epaules": 0.5}, 1, tags=("stability",)),
    _e("Écartés à l'élastique (pull-apart)", "pull", {"trapezes": 1, "epaules": 0.6, "dos": 0.5}, 1,
       equipment=("band",), joints=("shoulder",)),
    _e("Tractions négatives", "pull", {"dos": 1, "biceps": 0.6, "avantBras": 0.4}, 2, equipment=("bar", "gym"),
       joints=("shoulder",), easier="Rowing inversé sous une table", harder="Tractions", tags=("eccentric",)),
    _e("Tractions", "pull", {"dos": 1, "biceps": 0.7, "avantBras": 0.4}, 3, equipment=("bar", "gym"),
       joints=("shoulder",), easier="Tractions négatives"),
    # Épaules
    _e("Développé épaules léger", "shoulder", {"epaules": 1, "triceps": 0.6, "trapezes": 0.3}, 1,
       equipment=("dumbbell", "band"), joints=("shoulder",), harder="Développé militaire haltères"),
    _e("Développé militaire haltères", "shoulder", {"epaules": 1, "triceps": 0.6, "trapezes": 0.3}, 2,
       equipment=("dumbbell",), joints=("shoulder",), easier="Développé épaules léger"),
    _e("Élévations latérales", "shoulder", {"epaules": 1, "trapezes": 0.4}, 1, equipment=("dumbbell", "band"),
       joints=("shoulder",)),
    _e("Face pull élastique", "shoulder", {"epaules": 1, "trapezes": 0.7, "dos": 0.4}, 1, equipment=("band",),
       joints=("shoulder",)),
    _e("Pompes piquées (épaules)", "shoulder", {"epaules": 1, "triceps": 0.6, "trapezes": 0.3}, 2,
       joints=("shoulder", "wrist"), easier="Pompes inclinées", harder="Développé militaire haltères"),
    # Bras
    _e("Curl biceps haltères", "arms", {"biceps": 1, "avantBras": 0.5}, 1, equipment=("dumbbell", "band")),
    _e("Curl marteau", "arms", {"biceps": 1, "avantBras": 0.8}, 1, equipment=("dumbbell",)),
    _e("Curl biceps + extension triceps", "arms", {"biceps": 1, "triceps": 1, "avantBras": 0.4}, 1,
       equipment=("dumbbell", "band")),
    _e("Extension triceps au-dessus de la tête", "arms", {"triceps": 1}, 1, equipment=("dumbbell", "band"),
       joints=("shoulder",)),
    # Gainage ventral
    _e("Gainage ventral", "core_front", _CORE, 1, dose="time", joints=("back",),
       harder="Gainage avec toucher d'épaule"),
    _e("Position creuse (hollow)", "core_front", {"abdos": 1, "lombaires": 0.2}, 2, dose="time",
       easier="Dead bug"),
    _e("Dead bug", "core_front", {"abdos": 1}, 1, harder="Gainage ventral"),
    _e("Gainage avec toucher d'épaule", "core_front", {"abdos": 1, "epaules": 0.6, "triceps": 0.3}, 2,
       joints=("wrist",), easier="Gainage ventral", harder="Gainage dynamique (planche-pompe)", tags=("stability",)),
    _e("Gainage dynamique (planche-pompe)", "core_front", {"abdos": 1, "epaules": 0.6, "triceps": 0.3}, 3,
       joints=("wrist", "shoulder"), easier="Gainage avec toucher d'épaule"),
    _e("Mountain climbers", "core_front", {"abdos": 1, "epaules": 0.5, "quadriceps": 0.3}, 2, dose="time",
       joints=("wrist",), easier="Gainage ventral"),
    # Gainage latéral et rotation
    _e("Gainage latéral", "core_side", _SIDE, 1, dose="time", joints=("shoulder",),
       harder="Gainage latéral avec levée de jambe"),
    _e("Gainage latéral avec levée de jambe", "core_side", _SIDE, 2, dose="time", joints=("shoulder",),
       easier="Gainage latéral", tags=("stability",)),
    _e("Pallof press (élastique)", "core_side", {"obliques": 1, "abdos": 0.6}, 2, equipment=("band",),
       tags=("stability",)),
    _e("Gainage latéral sur les genoux", "core_side", _SIDE, 1, dose="time", harder="Gainage latéral"),
    _e("Crunch vélo", "core_side", {"obliques": 1, "abdos": 0.8}, 1),
    _e("Rotations russes", "core_side", {"obliques": 1, "abdos": 0.6}, 2, joints=("back",)),
    # Lombaires
    _e("Bird dog", "core_back", {"lombaires": 1, "fessiers": 0.6, "abdos": 0.4}, 1, harder="Superman",
       tags=("stability",)),
    _e("Nage au sol (swimmers)", "core_back", {"lombaires": 1, "dos": 0.5, "fessiers": 0.4, "epaules": 0.3}, 1,
       easier="Superman"),
    _e("Superman", "core_back", {"lombaires": 1, "fessiers": 0.5, "trapezes": 0.3}, 1, joints=("back",),
       easier="Bird dog"),
    # Cardio
    _e("Montées de genoux", "cardio", {"quadriceps": 1, "mollets": 0.6, "abdos": 0.4}, 1, impact=True,
       dose="time", joints=("ankle",), harder="Bonds alternés"),
    _e("Jumping jacks", "cardio", {"mollets": 1, "quadriceps": 0.5, "epaules": 0.5}, 1, impact=True, dose="time",
       joints=("ankle",), harder="Squat jacks"),
    _e("Squat jacks", "cardio", {"quadriceps": 1, "fessiers": 0.8, "mollets": 0.5}, 2, impact=True, dose="time",
       joints=("knee", "ankle"), easier="Jumping jacks"),
    _e("Burpees", "cardio", {"quadriceps": 1, "pecs": 0.6, "abdos": 0.5, "epaules": 0.4}, 3, impact=True,
       joints=("wrist", "knee"), easier="Squat jacks"),
    # Mouvements complets
    _e("Squat + développé (thruster léger)", "combo",
       {"quadriceps": 1, "fessiers": 0.7, "epaules": 0.8, "triceps": 0.4}, 1, equipment=("dumbbell",),
       joints=("knee", "shoulder"), harder="Thruster", combo=("squat", "shoulder")),
    _e("Squat goblet + développé", "combo", {"quadriceps": 1, "fessiers": 0.7, "epaules": 0.8, "triceps": 0.4}, 2,
       equipment=_LOAD, joints=("knee", "shoulder"), combo=("squat", "shoulder")),
    _e("Thruster", "combo", {"quadriceps": 1, "fessiers": 0.7, "epaules": 0.8, "triceps": 0.4}, 3,
       equipment=("dumbbell",), joints=("knee", "shoulder"), easier="Squat + développé (thruster léger)",
       combo=("squat", "shoulder")),
    _e("Fente arrière + rowing élastique", "combo", {"quadriceps": 1, "fessiers": 0.8, "dos": 0.7, "biceps": 0.3}, 2,
       equipment=("band",), unilateral=True, joints=("knee",), combo=("lunge", "pull")),
)

CATALOG: dict[str, Exercise] = {exercise.name: exercise for exercise in EXERCISES}

# Charge maison de chaque exercice chargé : ce qu'on a sous la main, tenu comme il faut.
HOME_LOADS: dict[str, str] = {
    "Squat gobelet": "un pack de 6 bouteilles d'eau contre la poitrine",
    "Squat sumo chargé": "un pack de 6 bouteilles d'eau entre les jambes",
    "Squat bulgare chargé": "un sac à dos chargé",
    "Fentes marchées chargées": "un sac à dos chargé",
    "Step-up chargé": "un sac à dos chargé",
    "Soulevé de terre roumain": "un pack de 6 bouteilles d'eau",
    "Soulevé de terre roumain unipodal": "une bouteille d'eau de 1,5 L dans chaque main",
    "Mollets lestés": "un sac à dos chargé",
    "Mollets assis lestés (soléaire)": "un pack de 6 bouteilles d'eau sur les genoux",
    "Développé couché au sol": "une bouteille d'eau de 1,5 L dans chaque main",
    "Rowing haltère unilatéral": "un pack de 6 bouteilles d'eau",
    "Squat goblet + développé": "une bouteille d'eau de 1,5 L dans chaque main",
}

# Version sans aucun matériel d'un exercice chargé : premier choix de « Remplacer ».
BODYWEIGHT_SWAPS: dict[str, str] = {
    "Squat gobelet": "Squat au poids du corps",
    "Squat sumo chargé": "Squat au poids du corps",
    "Squat bulgare chargé": "Squat bulgare",
    "Fentes marchées chargées": "Fentes arrière",
    "Step-up chargé": "Montées sur banc (step-up)",
    "Soulevé de terre roumain": "Good morning",
    "Soulevé de terre roumain unipodal": "Soulevé de terre unipodal",
    "Mollets lestés": "Mollets sur marche",
    "Mollets assis lestés (soléaire)": "Mollets sur marche",
    "Développé couché au sol": "Pompes (sur les genoux si besoin)",
    "Rowing haltère unilatéral": "Rowing inversé sous une table",
    "Squat goblet + développé": "Squat au poids du corps",
}


def exercise_for(name: str) -> Exercise | None:
    return CATALOG.get(name.strip())


def owned_equipment(values: list[str] | None) -> frozenset[str]:
    """Matériel du profil, débarrassé des valeurs inconnues."""
    return frozenset(value for value in (values or []) if value in OWNABLE_EQUIPMENT)
