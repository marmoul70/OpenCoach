"""Gammes d'échauffement : éducatifs de course guidés, en fin d'échauffement.

Chaque gamme se fait sur 20 à 30 m, puis retour en marchant (le temps de
changement). Elles ne comptent ni dans la charge ni dans le programme.
"""

from __future__ import annotations

from opencoach.coaching.mobility import MobilityRoutine, Stretch

# Retour en marchant au point de départ.
WALK_BACK_SECONDS = 20

_KNEES = Stretch(
    "Montées de genoux", 15,
    "Genoux à hauteur de hanche, petits pas rapides sur l'avant du pied, bras qui accompagnent.",
    "te pencher en arrière ou poser les talons.",
)
_HEELS = Stretch(
    "Talons-fesses", 15,
    "Les talons montent vers les fesses, genoux tournés vers le sol, appuis rapides et légers.",
    "pencher le buste en avant.",
)
_SKIP = Stretch(
    "Skipping bas", 15,
    "Petits pas très rapides, à peine décollés du sol, chevilles toniques. Tu avances doucement.",
    "poser les talons ou lever haut les genoux.",
)
_STRAIGHT = Stretch(
    "Jambes tendues", 15,
    "Jambes presque tendues, tu griffes le sol sous toi avec l'avant du pied, buste droit.",
    "taper du talon ou plier les genoux.",
)
_SIDE = Stretch(
    "Pas chassés", 15,
    "De profil, les pieds se rapprochent puis s'écartent, sur l'avant du pied, bras ouverts.",
    "croiser les pieds ou sautiller trop haut.", "côté",
)
_CROSS = Stretch(
    "Pas croisés", 15,
    "De profil, le pied arrière passe devant puis derrière l'autre, les hanches tournent, les épaules restent face à toi.",
    "regarder tes pieds : tu perds l'équilibre.", "côté",
)
_BOUNDS = Stretch(
    "Bonds alternés", 15,
    "Grandes foulées bondissantes, genou haut, réception sur l'avant du pied, bras actifs.",
    "te réceptionner sur le talon.",
)
_STRIDES = Stretch(
    "Accélérations progressives", 15,
    "Sur 80 m environ, accélère peu à peu jusqu'à 90 % de ta vitesse, en restant relâché ; retour en marchant.",
    "sprinter à fond ou crisper les épaules.", sets=3,
)


def _twice(drill: Stretch) -> Stretch:
    return Stretch(drill.name, drill.seconds, drill.how, drill.avoid, drill.sides, 2)


DRILL_ROUTINES: tuple[MobilityRoutine, ...] = (
    MobilityRoutine(
        "classic", "Gammes classiques",
        "À la fin de l'échauffement d'une séance de seuil, de VMA ou de vitesse.",
        (_KNEES, _HEELS, _SIDE, _SKIP, _STRAIGHT, _STRIDES),
        change=WALK_BACK_SECONDS,
    ),
    MobilityRoutine(
        "trail", "Gammes trail",
        "Appuis et coordination pour les terrains variés, avant une séance de côtes ou de trail.",
        (_KNEES, _SIDE, _CROSS, _BOUNDS, _SKIP, _twice(_STRIDES)),
        change=WALK_BACK_SECONDS,
    ),
    MobilityRoutine(
        "short", "Gammes courtes",
        "Quatre minutes pour réveiller les jambes : veille de course ou avant le départ.",
        (_SKIP, _HEELS, _KNEES, _twice(_STRIDES)),
        change=WALK_BACK_SECONDS,
    ),
)

# Séances dont l'échauffement se termine par des gammes.
WARMUP_DRILL_TYPES: dict[str, str] = {
    "aerobic_endurance": "classic",
    "tempo": "classic",
    "threshold": "classic",
    "vo2max": "classic",
    "speed_development": "classic",
    "race_specific": "classic",
    "uphill_threshold": "trail",
    "uphill_strength": "trail",
    "uphill_strength_endurance": "trail",
    "downhill_specificity": "trail",
    "pre_race_activation": "short",
}


def drills_for(session_type: str, *, trail: bool = False) -> str | None:
    key = WARMUP_DRILL_TYPES.get(session_type)
    if key == "classic" and trail:
        return "trail"
    return key
