"""Proprioception : équilibre et appuis, pour des chevilles qui encaissent.

Trois séances guidées de 9 à 11 minutes, sans matériel (un coussin ou une
serviette pliée pour l'instabilité). Facultatives, dans la bibliothèque :
elles ne comptent ni dans la charge ni dans le programme, et rien n'est
enregistré. Même écran guidé que les gammes et la souplesse.

L'équilibre sur une jambe, l'instabilité et les réceptions travaillées
réduisent le risque d'entorse de cheville, surtout après une première
entorse (programmes de prévention type « balance training »).
"""

from __future__ import annotations

from opencoach.coaching.mobility import MobilityRoutine, Stretch

# Pause entre deux exercices : changer de jambe, se replacer.
CHANGE_SECONDS = 15

PROPRIOCEPTION_BREATH = "Respire calmement par le nez : un souffle bloqué raidit le corps et fait vaciller."

_BALANCE = Stretch(
    "Équilibre sur une jambe", 30,
    "Pieds nus, debout sur une jambe, genou d'appui très légèrement fléchi, regard fixé sur un point devant toi. "
    "Les orteils s'étalent au sol et la cheville corrige toute seule.",
    "verrouiller le genou ou poser l'autre pied dès que ça bouge : laisse la cheville travailler.",
    "jambe", 2,
)
_SWING = Stretch(
    "Pendule de jambe", 30,
    "En équilibre sur une jambe, balance lentement l'autre jambe d'avant en arrière, sans toucher le sol. "
    "Le bassin reste face à toi.",
    "accélérer le mouvement ou te tenir au mur en permanence.",
    "jambe",
)
_TOE_RAISE = Stretch(
    "Montée sur pointe, une jambe", 30,
    "Sur une jambe, monte lentement sur la pointe du pied, tiens une seconde, redescends en trois secondes. "
    "Un doigt contre un mur si besoin, juste pour l'équilibre.",
    "laisser la cheville partir vers l'extérieur : le poids reste sur le gros orteil.",
    "jambe",
)
_EYES_CLOSED = Stretch(
    "Équilibre yeux fermés", 20,
    "Comme l'équilibre sur une jambe, puis ferme les yeux : sans la vue, la cheville et le pied font tout le travail. "
    "Près d'un mur ou d'une chaise.",
    "insister si tu poses le pied toutes les deux secondes : rouvre les yeux, reprends, puis réessaie.",
    "jambe", 2,
)
_TIGHTROPE = Stretch(
    "Marche funambule", 40,
    "Marche lentement sur une ligne droite, le talon du pied avant collé aux orteils du pied arrière, bras ouverts. "
    "Fais demi-tour au bout et reviens.",
    "regarder tes pieds : regarde loin devant.",
)
_CUSHION = Stretch(
    "Équilibre sur coussin", 30,
    "Debout sur une jambe sur un coussin de canapé ou une serviette pliée en quatre, genou souple. "
    "Le sol bouge : la cheville corrige en permanence, comme sur un sentier.",
    "te crisper ou remonter les épaules : tout reste souple au-dessus de la cheville.",
    "jambe", 2,
)
_STAR = Stretch(
    "Étoile sur une jambe", 40,
    "En appui sur une jambe, genou fléchi, va toucher le sol du bout de l'autre pied devant, sur le côté puis derrière, "
    "le plus loin possible, et reviens au centre entre chaque touche.",
    "t'appuyer sur le pied qui touche : il effleure le sol, tout le poids reste sur la jambe d'appui.",
    "jambe",
)
_ARABESQUE = Stretch(
    "Arabesque sans charge", 30,
    "Sur une jambe, penche le buste en avant pendant que l'autre jambe part tendue derrière, jusqu'à former un T, "
    "puis remonte lentement. Bras le long du corps ou écartés.",
    "arrondir le dos ou ouvrir la hanche de la jambe arrière : le bassin reste parallèle au sol.",
    "jambe",
)
_SIDE_HOPS = Stretch(
    "Sauts latéraux sur une jambe", 20,
    "Sur une jambe, petits sauts de gauche à droite au-dessus d'une ligne imaginaire, réception sur l'avant du pied, "
    "genou souple.",
    "sauter haut ou loin : des sauts bas et précis, la cheville stable à chaque réception.",
    "jambe", 2,
)
_LANDING = Stretch(
    "Réception sur une jambe", 30,
    "Petit saut en avant depuis les deux pieds, réception sur une seule jambe, genou fléchi au-dessus des orteils, "
    "tiens deux secondes immobile, puis recommence.",
    "laisser le genou rentrer vers l'intérieur à la réception, ou te réceptionner jambe tendue.",
    "jambe",
)
_EYES_CLOSED_CUSHION = Stretch(
    "Équilibre yeux fermés sur coussin", 20,
    "Sur une jambe, sur le coussin, puis ferme les yeux. Le plus difficile : quelques secondes tenues valent déjà beaucoup.",
    "le faire loin d'un appui : garde un mur ou une chaise à portée de main.",
    "jambe", 2,
)
_SINGLE_SQUAT = Stretch(
    "Mini-squat sur une jambe", 30,
    "Sur une jambe, descends lentement en fléchissant le genou d'un quart, fesses en arrière, puis remonte. "
    "Le genou reste aligné avec le deuxième orteil.",
    "descendre trop bas ou laisser le genou rentrer vers l'intérieur.",
    "jambe", 2,
)
_MULTI_HOPS = Stretch(
    "Sauts multidirectionnels sur une jambe", 20,
    "Sur une jambe, petits sauts devant, derrière, à gauche, à droite, en revenant chaque fois au centre. "
    "Chaque réception est souple et tenue une fraction de seconde.",
    "enchaîner sans contrôle : ralentis dès que la réception devient bancale.",
    "jambe", 2,
)
_TRUNK_TURN = Stretch(
    "Rotation du buste sur une jambe", 30,
    "En équilibre sur une jambe, bras tendus devant toi mains jointes, tourne lentement le buste à gauche puis à droite. "
    "Le bassin et le genou d'appui ne bougent pas.",
    "tourner le bassin avec les épaules : seul le haut du corps tourne.",
    "jambe",
)

PROPRIOCEPTION_ROUTINES: tuple[MobilityRoutine, ...] = (
    MobilityRoutine(
        "basics", "Équilibre de base",
        "Pour commencer, ou en reprise après une entorse quand la marche ne fait plus mal. "
        "Pieds nus, près d'un mur pour te rattraper.",
        (_BALANCE, _SWING, _TOE_RAISE, _EYES_CLOSED, _TIGHTROPE),
        change=CHANGE_SECONDS,
    ),
    MobilityRoutine(
        "trail", "Chevilles de trail",
        "Pour des chevilles qui encaissent pierres et racines. Un coussin de canapé ou une serviette pliée suffit.",
        (_CUSHION, _STAR, _ARABESQUE, _SIDE_HOPS, _LANDING),
        change=CHANGE_SECONDS,
    ),
    MobilityRoutine(
        "advanced", "Proprioception avancée",
        "Quand l'équilibre de base est facile : instabilité, yeux fermés et sauts. "
        "Arrête l'exercice dès que la cheville vacille sans contrôle.",
        (_EYES_CLOSED_CUSHION, _SINGLE_SQUAT, _MULTI_HOPS, _TRUNK_TURN, _LANDING),
        change=CHANGE_SECONDS,
    ),
)
