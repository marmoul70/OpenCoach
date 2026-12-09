"""Édition précédente d'une course et comparaison.

Deux courses sont deux éditions de la même épreuve quand leur nom,
débarrassé de l'année et du numéro d'édition, est identique et que leur
distance est proche. La comparaison reprend le temps, le classement et
l'allure de l'édition précédente face à l'objectif ou au résultat de
l'année.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from datetime import date

from opencoach.planning.race_plan import format_duration

# Distance jugée identique sous 3 %, même épreuve jusqu'à 25 %.
_SAME_COURSE_RATIO = 0.03
_SAME_RACE_RATIO = 0.25
_YEAR = re.compile(r"\b(19|20)\d{2}\b")
_EDITION = re.compile(r"\b\d+\s*(e|eme|ere|er|th|nd|rd|st)?\s*edition\b|\bedition\s*\d*\b")


@dataclass(frozen=True, slots=True)
class EditionRace:
    id: object
    name: str
    date: date
    status: str
    distance_km: float
    elevation_gain_m: float | None
    target_time_minutes: int | None
    # Temps retenu (saisi ou sortie associée).
    time_minutes: float | None
    ranking: int | None = None


@dataclass(frozen=True, slots=True)
class EditionComparison:
    previous: EditionRace
    lines: tuple[str, ...]


def normalize_race_name(name: str) -> str:
    """Nom sans accents, année ni numéro d'édition."""

    text = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    text = _YEAR.sub(" ", text)
    text = _EDITION.sub(" ", text)
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return " ".join(text.split())


def _close(first: float, second: float, ratio: float) -> bool:
    if first <= 0 or second <= 0:
        return False
    return abs(first - second) / max(first, second) <= ratio


def find_previous_edition(
    race: EditionRace,
    races: list[EditionRace] | tuple[EditionRace, ...],
) -> EditionRace | None:
    """Dernière édition courue (terminée ou abandonnée) avant celle-ci."""

    key = normalize_race_name(race.name)
    if not key:
        return None
    candidates = [
        other
        for other in races
        if other.id != race.id
        and other.date < race.date
        and other.status in {"completed", "abandoned"}
        and normalize_race_name(other.name) == key
        and _close(other.distance_km, race.distance_km, _SAME_RACE_RATIO)
    ]
    return max(candidates, key=lambda other: other.date, default=None)


def _gap(minutes: float) -> str:
    return format_duration(round(abs(minutes)))


def _pace(minutes: float, distance_km: float) -> str:
    seconds = round(minutes * 60 / distance_km)
    return f"{seconds // 60}:{seconds % 60:02d} /km"


def compare_editions(race: EditionRace, previous: EditionRace) -> EditionComparison:
    """Phrases de comparaison avec l'édition précédente."""

    year = previous.date.year
    lines: list[str] = []
    if previous.status == "abandoned":
        lines.append(f"Édition {year} : abandon. Cette année, l'objectif est d'abord de finir.")
    elif previous.time_minutes:
        ranking = f" ({previous.ranking}e)" if previous.ranking else ""
        lines.append(
            f"Édition {year} : {format_duration(round(previous.time_minutes))}{ranking}, "
            f"soit {_pace(previous.time_minutes, previous.distance_km)}."
        )
    else:
        lines.append(f"Édition {year} terminée, sans temps enregistré.")

    same_course = _close(previous.distance_km, race.distance_km, _SAME_COURSE_RATIO) and (
        previous.elevation_gain_m is None
        or race.elevation_gain_m is None
        or abs(previous.elevation_gain_m - race.elevation_gain_m)
        <= max(50.0, 0.1 * max(previous.elevation_gain_m, race.elevation_gain_m))
    )
    if not same_course:
        elevation = (
            f", {race.elevation_gain_m:.0f} m D+ contre {previous.elevation_gain_m:.0f}"
            if race.elevation_gain_m is not None and previous.elevation_gain_m is not None
            else ""
        )
        lines.append(
            f"Parcours modifié : {race.distance_km:g} km contre {previous.distance_km:g}{elevation} ; "
            "compare plutôt les allures."
        )

    if previous.status != "completed" or not previous.time_minutes:
        return EditionComparison(previous=previous, lines=tuple(lines))

    # Temps de référence de l'année : résultat si couru, sinon objectif.
    if race.status == "completed" and race.time_minutes:
        current, label = race.time_minutes, "Cette année"
    elif race.status == "planned" and race.target_time_minutes:
        current, label = float(race.target_time_minutes), "Ton objectif"
    else:
        return EditionComparison(previous=previous, lines=tuple(lines))

    if same_course:
        delta = current - previous.time_minutes
    else:
        # Parcours différent : comparer à allure égale.
        delta = current - previous.time_minutes * race.distance_km / previous.distance_km
    if abs(delta) < 1:
        verdict = "le même temps"
    elif delta < 0:
        verdict = f"{_gap(delta)} de mieux"
    else:
        verdict = f"{_gap(delta)} de plus"
    basis = "" if same_course else " à allure égale"
    lines.append(f"{label} : {format_duration(round(current))}, soit {verdict}{basis}.")
    return EditionComparison(previous=previous, lines=tuple(lines))
