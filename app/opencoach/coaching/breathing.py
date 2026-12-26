"""Respiration : consigne de souffle par exercice, exercices guidés et
conseils en courant.

Règles fixes, aucune saisie : de simples repères pour bien respirer.
"""

from __future__ import annotations

from dataclasses import dataclass

# Consigne de souffle d'un exercice de renforcement, selon le geste.
_HOLD = "Respire calmement et régulièrement : ne bloque jamais ton souffle."
_JUMP = "Souffle court et régulier, au rythme des appuis : ne retiens pas ton air."
_BY_MOVE: tuple[tuple[tuple[str, ...], str], ...] = (
    (("gainage", "isométrique", "tenu", "creuse"), _HOLD),
    (("sauté", "saut", "burpee", "bond", "mountain", "jack", "patineur", "pogo"), _JUMP),
    (("nage au sol",), "Respire calmement au rythme des bras et des jambes, sans bloquer."),
    (("leg curl",), "Souffle en ramenant les talons, inspire en tendant les jambes lentement."),
    (("tractions négatives",), "Souffle longuement pendant toute la descente."),
    (("traction",), "Souffle en tirant vers la barre, inspire en redescendant."),
    (("abduction", "coquillage"), "Souffle en ouvrant la jambe, inspire en revenant."),
    (("marche latérale",), "Respire régulièrement à chaque pas, sans bloquer."),
    (("crunch",), "Souffle en amenant le coude vers le genou, inspire en changeant de côté."),
    (("swing",), "Souffle fort quand les hanches poussent, inspire quand la charge redescend."),
    (("thruster", "+ développé"), "Inspire en descendant, souffle pendant la poussée des jambes et des bras."),
    (("pont", "hip thrust"), "Souffle en montant le bassin, inspire en redescendant."),
    (("pompe", "dips"), "Inspire en descendant, souffle en poussant."),
    (("développé",), "Souffle en poussant vers le haut, inspire en redescendant."),
    (("rowing", "tirage", "face pull"), "Souffle en tirant, inspire en relâchant."),
    (("curl",), "Souffle en montant la charge, inspire en redescendant."),
    (("extension",), "Souffle en tendant les bras, inspire en redescendant la charge."),
    (("élévation", "écarté"), "Souffle en ouvrant les bras, inspire en revenant."),
    (("nordic",), "Souffle longuement pendant toute la descente."),
    (("mollet",), "Souffle en montant sur la pointe, inspire en redescendant."),
    (("soulevé", "good morning"), "Inspire en descendant, souffle en remontant."),
    (("ruade",), "Souffle en poussant le talon vers le plafond, inspire en revenant."),
    (("squat", "fente", "step", "montée", "marche", "assis-debout", "pistol"), "Inspire en descendant, souffle en remontant."),
    (("bird dog", "dead bug", "superman", "y-t-w", "rotation", "pallof"), "Souffle pendant le mouvement, inspire en revenant."),
)
_DEFAULT = "Souffle pendant l'effort, inspire en revenant. Ne bloque pas ta respiration."
STRETCH_BREATH = "Expire en allant dans l'étirement, puis respire lentement : le muscle se relâche à chaque expiration."
DRILL_BREATH = "Respire librement, épaules basses : tout reste relâché."


def strength_breath(name: str) -> str:
    lowered = name.lower()
    return next(
        (text for words, text in _BY_MOVE if any(word in lowered for word in words)),
        _DEFAULT,
    )


@dataclass(frozen=True, slots=True)
class BreathingExercise:
    key: str
    name: str
    focus: str
    how: str
    inhale: int
    exhale: int
    minutes: int
    hold: int = 0
    hold_after: int = 0


BREATHING_EXERCISES: tuple[BreathingExercise, ...] = (
    BreathingExercise(
        "coherence", "Cohérence cardiaque",
        "Calme le cœur et l'esprit : le soir, ou quand le stress monte.",
        "Assis, dos droit, épaules relâchées. Inspire par le nez en gonflant le ventre, expire doucement par la bouche.",
        inhale=5, exhale=5, minutes=5,
    ),
    BreathingExercise(
        "belly", "Respiration ventrale",
        "Apprendre à respirer avec le ventre, ce qui sert aussi en courant.",
        "Allongé, une main sur le ventre, l'autre sur la poitrine. Seule la main du ventre bouge ; expire plus longtemps que tu n'inspires.",
        inhale=4, exhale=6, minutes=3,
    ),
    BreathingExercise(
        "recovery", "Récupérer après l'effort",
        "Après une répétition dure ou en fin de séance, pour faire redescendre le souffle.",
        "Debout, mains sur les hanches ou sur les genoux. Inspire par le nez, souffle longuement par la bouche comme dans une paille.",
        inhale=3, exhale=6, minutes=2,
    ),
    BreathingExercise(
        "square", "Avant le départ",
        "Respiration carrée, pour calmer le trac sur la ligne de départ.",
        "Debout ou assis. Inspire, garde l'air, expire, reste poumons vides : quatre temps égaux.",
        inhale=4, hold=4, exhale=4, hold_after=4, minutes=3,
    ),
)


@dataclass(frozen=True, slots=True)
class BreathingTip:
    title: str
    text: str


RUNNING_TIPS: tuple[BreathingTip, ...] = (
    BreathingTip(
        "Footing et sortie longue",
        "Tu dois pouvoir parler en phrases. Respire par le nez et la bouche, ventre relâché : environ 3 pas en inspirant, 3 pas en expirant.",
    ),
    BreathingTip(
        "Seuil 1 et seuil",
        "Rythme de 2 pas en inspirant, 2 pas en expirant. Au seuil 1, tu peux encore dire une phrase courte ; au seuil, seulement quelques mots.",
    ),
    BreathingTip(
        "VMA, vitesse et côtes",
        "Souffle rapide par la bouche, épaules basses. Insiste sur l'expiration : vider l'air aide à mieux reprendre.",
    ),
    BreathingTip(
        "Point de côté",
        "Ralentis, expire longuement en appuyant sur le côté douloureux. Un rythme impair (3 pas en inspirant, 2 en expirant) change le pied qui pose à l'expiration.",
    ),
    BreathingTip(
        "Pendant les récupérations",
        "Les premières secondes, souffle longuement par la bouche ; ta FC redescend plus vite qu'en haletant.",
    ),
)


_TIP_BY_TYPE = {
    "aerobic_easy": 0, "long_endurance": 0, "recovery": 0, "easy": 0,
    "aerobic_endurance": 1, "tempo": 1, "threshold": 1, "race_specific": 1,
    "vo2max": 2, "speed_development": 2, "uphill_threshold": 2,
    "uphill_strength": 2, "uphill_strength_endurance": 2,
}


def running_breath_advice(session_type: str) -> str | None:
    """Conseil de souffle donné dans la fiche d'une séance de course."""

    index = _TIP_BY_TYPE.get(session_type)
    if index is None:
        return None
    tip = RUNNING_TIPS[index]
    return f"Respiration : {tip.text[0].lower()}{tip.text[1:]}"
