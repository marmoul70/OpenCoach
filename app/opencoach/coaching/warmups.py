"""Échauffements détaillés, comme les séances : règles pures.

Course : l'étape d'échauffement (20 min au moins, point 62) est découpée en
lignes — footing très facile, montée d'allure, gammes, accélérations — selon
le type de séance. La montre reçoit toujours une seule étape : le détail est
une aide à l'écran, il ne change ni la durée ni la charge.

Renforcement et musculation : quelques exercices sans matériel, enchaînés
pendant les 4 minutes de mise en route déjà comptées dans la séance
(`strength_minutes`), avec des exercices qui ont tous leur dessin.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from opencoach.planning.sessions.duration.warmup import COOLDOWN_MINUTES, WARMUP_MINUTES

# --- Course ------------------------------------------------------------

_QUALITY = frozenset({"threshold", "tempo", "vo2max", "speed_development", "race_specific"})
_STEADY = frozenset({"aerobic_endurance"})
_UPHILL = frozenset({"uphill_threshold", "uphill_strength", "uphill_strength_endurance"})
_DOWNHILL = frozenset({"downhill_specificity"})
_LONG = frozenset({"long_endurance"})
_ACTIVATION = frozenset({"pre_race_activation"})
# D'une traite, sans échauffement à part (point 49).
NO_WARMUP_TYPES = frozenset({"aerobic_easy", "recovery", "return_to_running"})

CLASSIC_DRILLS = "Gammes : montées de genoux, talons-fesses, pas chassés, skipping, jambes tendues (20 m chacune, retour en marchant)"
TRAIL_DRILLS = "Gammes trail : montées de genoux, pas chassés, pas croisés, bonds alternés (20 m chacune, retour en marchant)"
SHORT_DRILLS = "Gammes courtes : skipping, talons-fesses, montées de genoux (20 m chacune)"

EASY_START = "Pas d'échauffement à part : pars plus doucement les 5 premières minutes, c'est ton échauffement."


def _footing(minutes: int, ramp_share: float) -> list[str]:
    """Footing très facile puis montée d'allure progressive."""

    minutes = max(minutes, 4)
    ramp = max(2, round(minutes * ramp_share))
    calm = minutes - ramp
    return [
        f"{calm} min de footing très facile, en aisance respiratoire",
        f"{ramp} min en accélérant peu à peu jusqu'à ton allure d'endurance",
    ]


def running_warmup(session_type: str, minutes: int | None = WARMUP_MINUTES) -> tuple[str, ...]:
    """Lignes de l'échauffement d'une course ; vide si la séance n'en a pas."""

    if session_type in NO_WARMUP_TYPES:
        return ()
    total = minutes or WARMUP_MINUTES
    if session_type in _QUALITY:
        return (
            *_footing(total - 6, 0.3),
            CLASSIC_DRILLS,
            "3 accélérations progressives de 80 m jusqu'à 90 % de ta vitesse, retour en marchant",
            "1 min de trot, puis tu attaques la première répétition",
        )
    if session_type in _STEADY:
        return (
            *_footing(total - 3, 0.3),
            "2 accélérations de 15 s, souples, retour en trottinant",
            "1 min de trot, puis tu passes à l'allure du seuil 1",
        )
    if session_type in _UPHILL:
        return (
            *_footing(total - 6, 0.25),
            TRAIL_DRILLS,
            "2 montées de 15 s à allure moyenne, buste droit, retour en marchant",
            "Rejoins le pied de la côte en trottinant",
        )
    if session_type in _DOWNHILL:
        return (
            *_footing(total - 6, 0.25),
            TRAIL_DRILLS,
            "2 descentes de 20 s tranquilles : petits pas rapides, regard 3 à 4 m devant",
            "Remonte en marchant, puis tu attaques la première descente",
        )
    if session_type in _LONG:
        return (
            f"{max(4, total - 5)} min très faciles : tu laisses le corps se réveiller",
            "5 min en montant peu à peu à l'allure de la sortie",
        )
    if session_type in _ACTIVATION:
        return (
            *_footing(total - 4, 0.3),
            SHORT_DRILLS,
            "2 accélérations de 15 s, relâché, retour en marchant",
        )
    return tuple(_footing(total, 0.3))


def running_cooldown(session_type: str, minutes: int | None = COOLDOWN_MINUTES) -> tuple[str, ...]:
    """Retour au calme d'une course ; vide si la séance se court d'une traite."""

    if session_type in NO_WARMUP_TYPES:
        return ()
    total = minutes or COOLDOWN_MINUTES
    return (
        f"{max(3, total - 2)} min de footing très facile, la respiration redescend",
        "2 min de marche, puis bois quelques gorgées",
    )


# --- Renforcement et musculation ---------------------------------------


@dataclass(frozen=True, slots=True)
class WarmupExercise:
    name: str
    reps: str
    # Version sur place des gammes (sinon la fiche de l'exercice).
    how: str | None = None
    avoid: str | None = None

    @property
    def label(self) -> str:
        return f"{self.name} {self.reps}"


_KNEES = WarmupExercise(
    "Montées de genoux", "30 s",
    "Sur place, genoux à hauteur de hanche, appuis rapides sur l'avant du pied, bras qui accompagnent.",
    "te pencher en arrière ou poser les talons.",
)
_HEELS = WarmupExercise(
    "Talons-fesses", "30 s",
    "Sur place, les talons montent vers les fesses, genoux tournés vers le sol, appuis légers.",
    "pencher le buste en avant.",
)
_SQUAT = WarmupExercise("Squat au poids du corps", "10")
_LUNGE = WarmupExercise("Fentes arrière", "5 par jambe")
_BRIDGE = WarmupExercise("Pont fessier", "10")
_CLIMBERS = WarmupExercise("Mountain climbers", "20 s")
_PUSH = WarmupExercise("Pompes inclinées", "8")
_YTW = WarmupExercise("Y-T-W au sol (dos)", "6")
_BIRD = WarmupExercise("Bird dog", "6 par côté")
_DEAD_BUG = WarmupExercise("Dead bug", "6 par côté")
_PLANK = WarmupExercise("Gainage ventral", "20 s")

_JACKS = WarmupExercise("Jumping jacks", "30 s", "Doucement pour commencer : petits sauts, bras à mi-hauteur, puis de plus en plus amples.", "atterrir talons d'abord.")
_FORWARD = WarmupExercise("Fente avant", "5 par jambe")

STRENGTH_WARMUPS: dict[str, tuple[WarmupExercise, ...]] = {
    "legs": (_KNEES, _HEELS, _SQUAT, _LUNGE, _BRIDGE),
    "upper": (_KNEES, _CLIMBERS, _PUSH, _YTW, _PLANK),
    "core": (_KNEES, _BIRD, _DEAD_BUG, _BRIDGE, _PLANK),
    "full": (_KNEES, _SQUAT, _PUSH, _LUNGE, _CLIMBERS),
    # HIIT : le cœur monte peu à peu avant les intervalles.
    "hiit": (_KNEES, _HEELS, _JACKS, _SQUAT, _FORWARD),
}

_UPPER = re.compile(r"pompe|développé|curl|rowing|tirage|dips|extension|écarté|élévation|y-t-w", re.IGNORECASE)
_LOWER = re.compile(r"squat|fente|pont|hip thrust|soulevé|step|mollet|nordic|saut|bond|chaise isométrique|swing|descente", re.IGNORECASE)
_CORE = re.compile(r"gainage|dead bug|bird dog|superman|rotations russes|pallof|mountain", re.IGNORECASE)


def strength_warmup_kind(exercise_names: list[str] | tuple[str, ...]) -> str:
    """Échauffement qui prépare les muscles de la séance."""

    upper = sum(bool(_UPPER.search(name)) for name in exercise_names)
    lower = sum(bool(_LOWER.search(name)) for name in exercise_names)
    core = sum(bool(_CORE.search(name)) for name in exercise_names)
    if upper and lower:
        return "full"
    if upper:
        return "upper"
    if core > lower:
        return "core"
    return "legs"


def strength_warmup(exercise_names: list[str] | tuple[str, ...]) -> tuple[WarmupExercise, ...]:
    return STRENGTH_WARMUPS[strength_warmup_kind(exercise_names)]


def strength_warmup_payload(exercise_names: list[str] | tuple[str, ...]) -> list[dict]:
    """Échauffement au format des exercices du renforcement guidé (une série chacun)."""

    return warmup_payload(strength_warmup(exercise_names))


def hiit_warmup_payload() -> list[dict]:
    return warmup_payload(STRENGTH_WARMUPS["hiit"])


def warmup_payload(exercises: tuple[WarmupExercise, ...]) -> list[dict]:
    from opencoach.coaching.breathing import strength_breath
    from opencoach.planning.sessions.prescription.exercise_guide import guide_for

    payload = []
    for item in exercises:
        guide = guide_for(item.name)
        payload.append({
            "name": item.name,
            "sets": 1,
            "reps": item.reps,
            "how": item.how or (guide.how if guide else None),
            "avoid": item.avoid or (guide.avoid if guide else None),
            "breath": strength_breath(item.name),
        })
    return payload
