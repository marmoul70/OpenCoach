"""Séances de musculation à la carte : bras, pectoraux, haut du corps, corps entier.

Facultatives, dans la bibliothèque, lancées avec le même écran guidé que le
renforcement du programme (séries, récupération, résumé à partager). Elles
ne comptent ni dans la charge ni dans le programme, et rien n'est
enregistré : le coach ne les propose jamais.

Charges modérées, exécution contrôlée : pour un coureur, le haut du corps
sert la posture, le travail des bras en côte et aux bâtons, pas la masse.
"""

from __future__ import annotations

from dataclasses import dataclass

from opencoach.planning.sessions.prescription.strength import StrengthExercise, strength_minutes


def _x(name: str, sets: int, reps: str) -> StrengthExercise:
    return StrengthExercise(name=name, sets=sets, reps=reps)


@dataclass(frozen=True, slots=True)
class GymSession:
    key: str
    name: str
    focus: str
    equipment: str
    exercises: tuple[StrengthExercise, ...]

    @property
    def minutes(self) -> int:
        """Durée réelle : séance en circuit (transitions de 15 s, pause de 90 s entre deux tours) et mise en route."""
        return round(strength_minutes(self.exercises))


GYM_SESSIONS: tuple[GymSession, ...] = (
    GymSession(
        "arms", "Bras",
        "Biceps et triceps : des bras qui tiennent en côte et aux bâtons.",
        "Deux haltères et une chaise.",
        (
            _x("Curl biceps haltères", 3, "12"),
            _x("Extension triceps au-dessus de la tête", 3, "12"),
            _x("Curl marteau", 3, "10"),
            _x("Dips sur chaise", 3, "10"),
            _x("Pompes serrées", 3, "8"),
        ),
    ),
    GymSession(
        "chest", "Pectoraux",
        "Le haut du buste : poussée et ouverture des épaules.",
        "Deux haltères et un banc ou une chaise.",
        (
            _x("Pompes", 3, "12"),
            _x("Développé couché au sol", 3, "10"),
            _x("Écarté au sol", 3, "12"),
            _x("Pompes inclinées", 3, "12"),
            _x("Pompes déclinées", 3, "8"),
        ),
    ),
    GymSession(
        "upper", "Haut du corps",
        "Pousser, tirer, épaules et dos : une posture qui tient en fin de course.",
        "Deux haltères et un banc ou une chaise.",
        (
            _x("Pompes", 3, "10"),
            _x("Rowing haltère unilatéral", 3, "10 par bras"),
            _x("Développé militaire haltères", 3, "10"),
            _x("Élévations latérales", 3, "12"),
            _x("Y-T-W au sol (dos)", 3, "8 de chaque"),
        ),
    ),
    GymSession(
        "full", "Corps entier",
        "Jambes, tronc et bras dans les mêmes mouvements.",
        "Deux haltères (ou une kettlebell).",
        (
            _x("Squat goblet + développé", 3, "10"),
            _x("Soulevé de terre roumain", 3, "10"),
            _x("Rowing renegade (planche + rowing)", 3, "8 par bras"),
            _x("Fentes arrière", 3, "10 par jambe"),
            _x("Kettlebell swing", 3, "15"),
        ),
    ),
    GymSession(
        "legs", "Jambes et fessiers",
        "Cuisses, fessiers, ischios et mollets : la force qui pousse en côte et retient en descente.",
        "Deux haltères (ou une kettlebell) et une marche.",
        (
            _x("Squat gobelet", 3, "12"),
            _x("Fente avant", 3, "10 par jambe"),
            _x("Soulevé de terre roumain", 3, "10"),
            _x("Hip thrust", 3, "12"),
            _x("Mollets lestés", 3, "15"),
        ),
    ),
    GymSession(
        "bodyweight", "Corps entier sans matériel",
        "À la maison ou en voyage, juste ton poids du corps.",
        "Aucun.",
        (
            _x("Squat au poids du corps", 3, "15"),
            _x("Pompes", 3, "10"),
            _x("Fentes arrière", 3, "10 par jambe"),
            _x("Superman", 3, "12"),
            _x("Mountain climbers", 3, "30 s"),
            _x("Burpees", 3, "8"),
        ),
    ),
)
