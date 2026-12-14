"""Ralentissement de l'athlète au fil d'une longue sortie.

Sur chaque sortie d'au moins 2 h 30, le temps mis par kilomètre à plat
équivalent (pentes comptées) est comparé entre la première et la seconde
moitié. La médiane donne le ralentissement habituel, reporté sur les
temps de passage d'une course longue.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from math import sqrt
from statistics import median

MIN_OUTING_MINUTES = 150.0
MIN_OUTINGS = 3
# En dessous, une course se court autrement qu'une longue sortie.
MIN_RACE_MINUTES = 150.0
_WARMUP_MINUTES = 10.0
# Bornes : personne ne finit aussi frais, et on n'extrapole pas un jour noir.
_MIN_FADE = 0.05
_MAX_FADE = 0.30


@dataclass(frozen=True, slots=True)
class PaceFade:
    """Ralentissement du départ à l'arrivée, rapporté à la racine des heures."""

    rate: float
    outing_count: int

    def at(self, minutes: float) -> float | None:
        """Part perdue entre départ et arrivée (0,2 = 20 %), None si trop court."""

        if minutes < MIN_RACE_MINUTES:
            return None
        # Racine de la durée : prolonge avec prudence des sorties plus courtes.
        return min(max(self.rate * sqrt(minutes / 60), _MIN_FADE), _MAX_FADE)


def second_half_slowdown(fade: float) -> float:
    """Seconde moitié par rapport à la première, pour un ralentissement régulier."""

    return (1 + 0.75 * fade) / (1 + 0.25 * fade) - 1


def outing_fade_rate(chunks: Sequence[tuple[float, float]]) -> float | None:
    """``chunks`` : (minutes, km à plat équivalents) dans l'ordre de la sortie."""

    total = sum(minutes for minutes, _ in chunks)
    if total < MIN_OUTING_MINUTES:
        return None
    middle = (_WARMUP_MINUTES + total) / 2
    halves = [[0.0, 0.0], [0.0, 0.0]]
    elapsed = 0.0
    for minutes, effort in chunks:
        if elapsed >= _WARMUP_MINUTES:
            half = halves[elapsed + minutes / 2 >= middle]
            half[0] += minutes
            half[1] += effort
        elapsed += minutes
    if not all(effort > 0 and minutes > 0 for minutes, effort in halves):
        return None
    slowdown = (halves[1][0] / halves[1][1]) / (halves[0][0] / halves[0][1]) - 1
    # Réciproque de ``second_half_slowdown`` ; au-delà de 100 %, donnée fausse.
    if not -0.5 < slowdown < 1.0:
        return None
    fade = slowdown / (0.75 - 0.25 * (1 + slowdown))
    return fade / sqrt(total / 60)


def build_pace_fade(rates: Sequence[float | None]) -> PaceFade | None:
    values = [rate for rate in rates if rate is not None]
    if len(values) < MIN_OUTINGS:
        return None
    return PaceFade(rate=median(values), outing_count=len(values))
