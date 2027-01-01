"""La priorité d'un bloc : quelle séance revient plus souvent.

La priorité ne touche ni au nombre de séances dures ni à la charge : elle
choisit plus souvent, parmi les séances déjà prévues, celle qui travaille le
point faible. Les autres qualités restent entretenues, et un trail garde
toujours sa séance en courant.
"""

from __future__ import annotations

from datetime import date

from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.week_number import continuous_week_number

CLIMB = "climb"
DESCENT = "descent"
ENDURANCE = "endurance"
THRESHOLD = "threshold"
VMA = "vma"
# Mesuré, rien ne ressort / pas assez de mesures.
BALANCED = "balanced"
UNKNOWN = "unknown"

FOCUS_LABELS = {
    CLIMB: "la montée",
    DESCENT: "la descente",
    ENDURANCE: "l'endurance longue",
    THRESHOLD: "le seuil",
    VMA: "la VMA",
}

RELIEF_FOCUSES = frozenset({CLIMB, DESCENT})

# Séance en courant qui travaille chaque priorité.
RUNNING_FOCUS = {
    ENDURANCE: TrainingStimulus.AEROBIC_ENDURANCE,
    THRESHOLD: TrainingStimulus.THRESHOLD,
    VMA: TrainingStimulus.VO2MAX,
}


def two_weeks_in_three(week_start: date) -> bool:
    return continuous_week_number(week_start) % 3 != 2


def focused_cycle(
    cycle: tuple[TrainingStimulus, ...], focus: str | None
) -> tuple[TrainingStimulus, ...]:
    """Le cycle avec la priorité une fois sur deux, les autres gardées."""

    wanted = RUNNING_FOCUS.get(focus or "")
    if wanted is None or wanted not in cycle:
        return cycle
    return tuple(
        item
        for other in cycle
        if other is not wanted
        for item in (wanted, other)
    )


# Types de séance qui travaillent chaque priorité.
FOCUS_SESSION_TYPES = {
    CLIMB: frozenset({"uphill_strength", "uphill_strength_endurance", "uphill_threshold"}),
    DESCENT: frozenset({"downhill_specificity"}),
    ENDURANCE: frozenset({"aerobic_endurance", "long_endurance"}),
    THRESHOLD: frozenset({"threshold"}),
    VMA: frozenset({"vo2max"}),
}


def focus_effect(focus: str, *, trail: bool) -> str:
    """Ce que la priorité change dans le plan, dit à l'athlète."""

    if focus == CLIMB:
        return (
            "Les séances de côte reviennent plus souvent, à la place d'autres séances dures. "
            "Tu gardes du travail en courant."
        )
    if focus == DESCENT:
        return (
            "Les séances de descente reviennent plus souvent dès les semaines de développement, "
            "pour tes cuisses et ta technique."
        )
    if focus == ENDURANCE:
        return (
            "Les séances au seuil 1, un effort soutenu que tu peux tenir longtemps, reviennent "
            "plus souvent. Tes sorties longues progressent comme prévu."
        )
    other = "la VMA" if focus == THRESHOLD else "le seuil"
    name = "Le seuil" if focus == THRESHOLD else "La VMA"
    tail = " Tu gardes ta séance de relief." if trail else ""
    return f"{name} revient plus souvent que {other}, qui reste entretenu{'' if other == 'le seuil' else 'e'}.{tail}"
