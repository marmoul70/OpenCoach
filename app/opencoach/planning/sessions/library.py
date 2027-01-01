"""Catalogue de la bibliothèque de séances du coach.

Construit à partir des listes de variantes réellement utilisées par le
moteur : la page « Bibliothèque » montre donc exactement ce dont le coach
dispose. Chaque séance est illustrée par un exemple calculé pour une
durée type (le coach adapte ensuite le nombre de répétitions au temps
disponible).
"""

from __future__ import annotations

from dataclasses import dataclass, replace

from opencoach.coaching.breathing import BREATHING_EXERCISES, RUNNING_TIPS
from opencoach.coaching.drills import DRILL_ROUTINES
from opencoach.coaching.gym_sessions import GYM_SESSIONS
from opencoach.coaching.field_tests import COOLDOWN_MINUTES, FIELD_TESTS
from opencoach.coaching.hiit_sessions import HIIT_SESSIONS
from opencoach.coaching.mobility import ROUTINES
from opencoach.coaching.proprioception import PROPRIOCEPTION_ROUTINES
from opencoach.coaching.warmups import STRENGTH_WARMUPS, EASY_START, running_cooldown, running_warmup, strength_warmup
from opencoach.planning.sessions.generators import deterministic
from opencoach.planning.sessions.prescription import intervals as iv
from opencoach.planning.sessions.prescription import strength as st
from opencoach.planning.sessions.prescription.exercise_guide import guide_for
from opencoach.planning.weekly import variety_rotation as vr
from opencoach.planning.weekly.training_envelope import TrainingPhase

PHASE_LABELS = {
    TrainingPhase.FOUNDATION: "Fondation",
    TrainingPhase.BASE: "Base",
    TrainingPhase.BUILD: "Développement",
    TrainingPhase.SPECIFIC: "Spécifique",
    TrainingPhase.TAPER: "Affûtage",
}
_LEVEL_LABELS = {
    "general": "Base",
    "strength": "Développement",
    "specific": "Spécifique",
    "maintenance": "Entretien (affûtage, reprise)",
}


@dataclass(frozen=True, slots=True)
class LibraryExercise:
    name: str
    label: str
    how: str
    avoid: str


@dataclass(frozen=True, slots=True)
class LibrarySession:
    name: str
    phases: tuple[str, ...]
    example: str
    exercises: tuple[LibraryExercise, ...] = ()
    # Le moteur fait tourner cette séance : on peut la mettre en favori
    # ou l'éviter (préférence enregistrée sous ``name``).
    preferable: bool = False
    # Échauffement et retour au calme détaillés, une ligne par étape.
    warmup: tuple[str, ...] = ()
    cooldown: tuple[str, ...] = ()
    # Séance d'une traite : un conseil de départ au lieu d'un échauffement.
    start_note: str | None = None
    # Comment courir le travail : allure et sensation.
    effort: str | None = None
    # Test de terrain : on peut le programmer depuis la bibliothèque.
    field_test: str | None = None


@dataclass(frozen=True, slots=True)
class LibraryFamily:
    key: str
    title: str
    description: str
    sessions: tuple[LibrarySession, ...]


def _interval_sessions(variants, phases: tuple[str, ...], minutes: int) -> list[LibrarySession]:
    sessions = []
    for name, build in variants:
        intervals = None
        for duration in (minutes, minutes + 20, minutes + 40):
            intervals = build(duration * 60)
            if intervals is not None:
                break
        example = (
            iv._format_variant_description(name, intervals).split(" : ", 1)[-1]
            if intervals is not None
            else "Selon le temps disponible."
        )
        sessions.append(
            LibrarySession(
                name=name,
                phases=phases,
                example=f"Exemple en {duration} min : {example}",
                preferable=True,
            )
        )
    return sessions


def _merge(sessions: list[LibrarySession]) -> tuple[LibrarySession, ...]:
    """Une même séance présente dans plusieurs phases n'apparaît qu'une fois."""

    merged: dict[str, LibrarySession] = {}
    for session in sessions:
        known = merged.get(session.name)
        if known is None:
            merged[session.name] = session
        else:
            phases = known.phases + tuple(p for p in session.phases if p not in known.phases)
            merged[session.name] = LibrarySession(
                name=known.name,
                phases=phases,
                example=known.example,
                exercises=known.exercises,
                preferable=known.preferable,
            )
    return tuple(merged.values())


def _strength_sessions(library: dict, title: str) -> tuple[LibrarySession, ...]:
    return tuple(
        LibrarySession(
            name=f"{title} · {_LEVEL_LABELS[level]}",
            phases=(_LEVEL_LABELS[level],),
            example="; ".join(exercise.describe() for exercise in exercises),
            exercises=tuple(
                LibraryExercise(
                    name=exercise.name,
                    label=exercise.describe(),
                    how=guide.how if (guide := guide_for(exercise.name)) else "",
                    avoid=guide.avoid if guide else "",
                )
                for exercise in exercises
            ),
        )
        for level, exercises in library.items()
    )


def _catalogue() -> tuple[LibraryFamily, ...]:
    base, dev = ("Base",), ("Développement", "Spécifique")
    long_runs = [
        LibrarySession(name=text.rstrip("."), phases=(PHASE_LABELS[phase],), example="", preferable=True)
        for phase, texts in deterministic._LONG_RUN_VARIANTS.items()
        for text in texts
    ]
    long_runs.append(
        LibrarySession(
            name="Week-end choc",
            phases=("Développement", "Spécifique"),
            example=(
                f"Long trail (≥ {vr.LONG_TRAIL_DISTANCE_KM:.0f} km ou ≥ {vr.LONG_TRAIL_ELEVATION_M:.0f} m D+), 2 et 4 semaines avant le pic : "
                "sortie longue le samedi, puis seconde sortie d'environ la moitié "
                "le dimanche, sur jambes fatiguées."
            ),
        )
    )
    return (
        LibraryFamily(
            key="easy",
            title="Endurance fondamentale",
            description="Footings faciles, récupération et activation avant course : la base de la semaine.",
            sessions=(
                LibrarySession("Endurance facile", ("Toutes",), "D'une traite, à allure facile (zone 1-2), sans échauffement ni retour au calme."),
                LibrarySession("Récupération", ("Toutes",), "Footing très facile, zone 1, pour finir plus frais qu'au départ."),
                LibrarySession("Activation avant course", ("Affûtage",), "Footing court et 2 à 4 accélérations de 20 s."),
            ),
        ),
        LibraryFamily(
            key="sv1",
            title="Seuil 1 (SV1) — endurance active",
            description=(
                "Une semaine sur deux, un footing devient une séance au seuil 1, "
                "à l'écart des séances clés (base, développement, spécifique)."
            ),
            sessions=_merge(_interval_sessions(iv._SV1_VARIANTS, ("Base", "Développement", "Spécifique"), 50)),
        ),
        LibraryFamily(
            key="sv2",
            title="Seuil 2 (SV2) — seuil",
            description="Effort soutenu mais contrôlé, proche de l'allure tenue une heure. Forme différente chaque semaine.",
            sessions=_merge(
                _interval_sessions(iv._THRESHOLD_BASE_VARIANTS, base, 45)
                + _interval_sessions(iv._THRESHOLD_DEVELOPMENT_VARIANTS, dev, 50)
            ),
        ),
        LibraryFamily(
            key="vo2max",
            title="VMA (VO2max)",
            description=(
                "Fractions de 30 s à 4 min pour développer la consommation d'oxygène : "
                "courtes en base, de plus en plus longues à l'approche de la course."
            ),
            sessions=_merge(
                _interval_sessions(iv._VO2MAX_BASE_VARIANTS, base, 35)
                + _interval_sessions(iv._VO2MAX_DEVELOPMENT_VARIANTS, ("Développement",), 40)
                + _interval_sessions(iv._VO2MAX_SPECIFIC_VARIANTS, ("Spécifique",), 40)
            ),
        ),
        LibraryFamily(
            key="uphill",
            title="Côtes (D+)",
            description=(
                "Pour les trails, une semaine sur deux, la qualité devient une séance de côte "
                "adaptée à la phase et calée sur les montées de la prochaine course."
            ),
            sessions=_merge(
                _interval_sessions(iv._UPHILL_STRENGTH_VARIANTS, ("Base", "Développement"), 35)
                + _interval_sessions(iv._UPHILL_THRESHOLD_BASE_VARIANTS, base, 40)
                + _interval_sessions(iv._UPHILL_THRESHOLD_DEVELOPMENT_VARIANTS, dev, 45)
                + _interval_sessions(iv._UPHILL_THRESHOLD_LONG_CLIMB_VARIANTS, ("Course aux longues montées",), 50)
                + [
                    LibrarySession(
                        "Force-endurance en côte",
                        dev,
                        "Circuit : 45 s à 1 min de chaise isométrique, 45 s à 1 min de course en côte, "
                        "récupération en descendant ; de 8 à 12 tours, un cran de plus à chaque circuit fait.",
                    )
                ]
            ),
        ),
        LibraryFamily(
            key="downhill",
            title="Descentes (D−)",
            description="Descentes techniques pour habituer les cuisses à l'excentrique, calées sur la course.",
            sessions=_merge(
                _interval_sessions(iv._DOWNHILL_VARIANTS, ("Spécifique",), 40)
                + _interval_sessions(iv._DOWNHILL_LONG_VARIANTS, ("Course aux longues descentes",), 50)
            ),
        ),
        LibraryFamily(
            key="long",
            title="Sorties longues",
            description="La forme change d'une semaine à l'autre selon la phase ; répétition générale la semaine du pic.",
            sessions=_merge(long_runs),
        ),
        LibraryFamily(
            key="strength_legs",
            title="Renforcement jambes",
            description="Exercices tournants, une série de plus dès la 3e semaine de la phase (5 exercices au plus).",
            sessions=_strength_sessions(st._LOWER_BODY, "Jambes"),
        ),
        LibraryFamily(
            key="strength_body",
            title="Renforcement tronc, haut du corps, corps entier",
            description=(
                "La seconde séance de renforcement alterne chaque semaine : tronc, "
                "haut du corps (bras, dos), corps entier. Entretien : tronc seulement."
            ),
            sessions=(
                _strength_sessions(st._CORE, "Tronc")
                + _strength_sessions(st._UPPER_BODY, "Haut du corps")
                + _strength_sessions(st._FULL_BODY, "Corps entier")
            ),
        ),
        LibraryFamily(
            key="gym",
            title="Musculation",
            description=(
                "Séances à la carte : bras, pectoraux, haut du corps, corps entier. Lance-les en séance guidée, "
                "série par série. Facultatives : elles ne comptent ni dans ta charge ni dans ton programme. "
                "Évite-les la veille d'une grosse séance de course."
            ),
            sessions=tuple(
                LibrarySession(
                    name=session.name,
                    phases=(f"{session.minutes} min", session.equipment),
                    example=session.focus,
                    exercises=tuple(
                        LibraryExercise(
                            name=exercise.name,
                            label=exercise.describe(),
                            how=guide.how if (guide := guide_for(exercise.name)) else "",
                            avoid=guide.avoid if guide else "",
                        )
                        for exercise in session.exercises
                    ),
                )
                for session in GYM_SESSIONS
            ),
        ),
        LibraryFamily(
            key="hiit",
            title="HIIT",
            description=(
                "Circuits courts et intenses au poids du corps : 40/20, Tabata, EMOM, pliométrie trail, sans saut. "
                "L'écran guidé enchaîne les tours et lance le chrono tout seul. Facultatifs : ni dans ta charge ni dans "
                "ton programme. Pas la veille d'une grosse séance de course, ni pendant une semaine allégée."
            ),
            sessions=tuple(
                LibrarySession(
                    name=session.name,
                    phases=(f"{session.minutes} min", session.format),
                    example=session.focus,
                    exercises=tuple(
                        LibraryExercise(
                            name=move.name,
                            label=f"{move.name} · {session.rounds} × {session.reps}",
                            how=" ".join(filter(None, [move.note, guide.how if (guide := guide_for(move.name)) else None])),
                            avoid=guide.avoid if guide else "",
                        )
                        for move in session.moves
                    ),
                )
                for session in HIIT_SESSIONS
            ),
        ),
        LibraryFamily(
            key="tests",
            title="Tests de terrain",
            description=(
                "Pour mesurer ta VMA ou ton seuil, une fois tous les deux ou trois mois, reposé : programme-le, fais-le "
                "avec la montre, associe la sortie, puis valide le résultat proposé. Rien n'est changé sans toi."
            ),
            sessions=tuple(
                LibrarySession(
                    name=test.title,
                    phases=(f"{test.total_minutes} min", "VMA" if test.metric == "vma" else "Seuil"),
                    example=test.summary,
                    warmup=test.warmup,
                    cooldown=(f"{COOLDOWN_MINUTES} min de footing très lent, puis marche.",),
                    effort=" ".join((*test.effort, test.terrain)),
                    field_test=test.key,
                )
                for test in FIELD_TESTS
            ),
        ),
        LibraryFamily(
            key="mobility",
            title="Souplesse",
            description=(
                "Étirements guidés, sans matériel, proposés une ou deux fois par semaine les jours calmes. "
                "Facultatifs : ils ne comptent ni dans ta charge ni dans ton programme."
            ),
            sessions=tuple(
                LibrarySession(
                    name=routine.name,
                    phases=(f"{routine.minutes} min",),
                    example=routine.focus,
                    exercises=tuple(
                        LibraryExercise(name="", label=item.label, how=item.how, avoid=item.avoid)
                        for item in routine.stretches
                    ),
                    preferable=True,
                )
                for routine in ROUTINES
            ),
        ),
        LibraryFamily(
            key="drills",
            title="Gammes d'échauffement",
            description=(
                "Éducatifs de course sur 20 à 30 m, retour en marchant, à la fin de l'échauffement "
                "des séances de seuil, de VMA, de vitesse et de côtes. La fiche de la séance te les propose."
            ),
            sessions=tuple(
                LibrarySession(
                    name=routine.name,
                    phases=(f"{routine.minutes} min",),
                    example=routine.focus,
                    exercises=tuple(
                        LibraryExercise(name="", label=item.label, how=item.how, avoid=item.avoid)
                        for item in routine.stretches
                    ),
                )
                for routine in DRILL_ROUTINES
            ),
        ),
        LibraryFamily(
            key="proprioception",
            title="Proprioception",
            description=(
                "Équilibre et appuis sur une jambe, coussin et petits sauts, pour des chevilles qui encaissent "
                "les terrains variés et moins d'entorses. Dix minutes, deux à trois fois par semaine, "
                "facultatif : ni dans ta charge ni dans ton programme."
            ),
            sessions=tuple(
                LibrarySession(
                    name=routine.name,
                    phases=(f"{routine.minutes} min",),
                    example=routine.focus,
                    exercises=tuple(
                        LibraryExercise(name="", label=item.label, how=item.how, avoid=item.avoid)
                        for item in routine.stretches
                    ),
                )
                for routine in PROPRIOCEPTION_ROUTINES
            ),
        ),
        LibraryFamily(
            key="breathing",
            title="Respiration",
            description=(
                "Exercices guidés de quelques minutes pour te calmer, récupérer ou gérer le trac, "
                "et repères pour respirer en courant."
            ),
            sessions=tuple(
                LibrarySession(
                    name=item.name,
                    phases=(f"{item.minutes} min",),
                    example=item.focus,
                )
                for item in BREATHING_EXERCISES
            )
            + (
                LibrarySession(
                    name="Respirer en courant",
                    phases=("Repères",),
                    example=" ".join(f"{tip.title} : {tip.text}" for tip in RUNNING_TIPS),
                ),
            ),
        ),
    )



# Type de séance du moteur dont chaque famille de course reprend l'échauffement.
_RUNNING_TYPES = {
    "sv1": "aerobic_endurance",
    "sv2": "threshold",
    "vo2max": "vo2max",
    "uphill": "uphill_strength",
    "downhill": "downhill_specificity",
    "long": "long_endurance",
}
_STRENGTH_FAMILIES = frozenset({"strength_legs", "strength_body", "gym"})

# Mêmes repères que le moteur (allures du point 57).
_EFFORT = {
    "sv1": "Vers 75 % de ta VMA : tu peux encore parler par phrases courtes. Régulier du début à la fin.",
    "sv2": "Vers 84,5 % de ta VMA, l'allure tenue une heure en course : soutenu mais contrôlé, jamais à fond.",
    "vo2max": "À ta VMA : la dernière répétition doit être aussi rapide que la première. Récupère en trottinant.",
    "uphill": "À l'effort plutôt qu'à l'allure : petits pas, buste droit, bras actifs. Redescends en trottinant ou en marchant.",
    "downhill": "Petits pas rapides, regard loin devant, buste légèrement penché vers l'avant : laisse rouler sans freiner.",
    "long": "Facile et régulier : tu dois finir avec l'envie de continuer. Bois et mange avant d'avoir soif ou faim.",
}


def _with_warmup(family: LibraryFamily, session: LibrarySession) -> LibrarySession:
    if family.key == "easy":
        if session.name == "Activation avant course":
            return replace(
                session,
                warmup=running_warmup("pre_race_activation"),
                cooldown=running_cooldown("pre_race_activation"),
            )
        return replace(session, start_note=EASY_START)
    if family.key in _RUNNING_TYPES:
        kind = _RUNNING_TYPES[family.key]
        return replace(
            session, warmup=running_warmup(kind), cooldown=running_cooldown(kind), effort=_EFFORT[family.key],
        )
    if family.key == "hiit":
        return replace(session, warmup=tuple(item.label for item in STRENGTH_WARMUPS["hiit"]))
    if family.key in _STRENGTH_FAMILIES and session.exercises:
        names = [exercise.name for exercise in session.exercises]
        return replace(session, warmup=tuple(item.label for item in strength_warmup(names)))
    return session


def build_session_library() -> tuple[LibraryFamily, ...]:
    """Catalogue, chaque séance avec son échauffement détaillé."""

    return tuple(
        replace(family, sessions=tuple(_with_warmup(family, session) for session in family.sessions))
        for family in _catalogue()
    )
