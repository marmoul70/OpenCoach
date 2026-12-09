"""Bilan de saison (année civile) : chiffres, régularité, records, conseils.

Fonctions pures : le service fournit les sorties et les courses déjà
dédoublonnées. Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

from opencoach.coaching.monthly_summary import MONTH_NAMES

# Hausse de volume au-delà de laquelle la progression est jugée rapide.
_FAST_GROWTH = 0.30
# Part des semaines actives sous laquelle la régularité est le levier n°1.
_REGULARITY_TARGET = 0.6
# Part des séances prévues réalisées jugée bonne.
_COMPLIANCE_TARGET = 0.8
# D+ par km en dessous duquel un traileur manque de dénivelé.
_TRAIL_ELEVATION_PER_KM = 25


@dataclass(frozen=True, slots=True)
class SeasonRun:
    day: date
    name: str
    distance_km: float
    elevation_gain_m: float
    minutes: float


@dataclass(frozen=True, slots=True)
class SeasonRace:
    day: date
    name: str
    distance_km: float | None
    elevation_gain_m: float | None
    time_minutes: int | None


@dataclass(frozen=True, slots=True)
class SeasonTotals:
    distance_km: float = 0.0
    elevation_gain_m: float = 0.0
    minutes: float = 0.0
    count: int = 0


@dataclass(frozen=True, slots=True)
class SeasonRecord:
    label: str
    value: str
    name: str
    day: date


@dataclass(frozen=True, slots=True)
class MonthVolume:
    month: int
    label: str
    distance_km: float
    elevation_gain_m: float


@dataclass(frozen=True, slots=True)
class SeasonReview:
    year: int
    totals: SeasonTotals
    previous: SeasonTotals | None
    months: tuple[MonthVolume, ...]
    active_weeks: int
    elapsed_weeks: int
    longest_streak_weeks: int
    records: tuple[SeasonRecord, ...]
    races: tuple[SeasonRace, ...]
    other_minutes: float
    planned_sessions: int
    completed_sessions: int
    headline: str
    highlights: tuple[str, ...] = field(default_factory=tuple)
    advice: tuple[str, ...] = field(default_factory=tuple)


def _totals(runs: list[SeasonRun]) -> SeasonTotals:
    return SeasonTotals(
        distance_km=round(sum(run.distance_km for run in runs), 1),
        elevation_gain_m=round(sum(run.elevation_gain_m for run in runs)),
        minutes=round(sum(run.minutes for run in runs)),
        count=len(runs),
    )


def _number(value: float) -> str:
    return f"{value:,.0f}".replace(",", " ")


def _hours(minutes: float) -> str:
    hours, rest = divmod(int(round(minutes)), 60)
    return f"{hours} h {rest:02d}" if hours else f"{rest} min"


def _date_label(day: date) -> str:
    return f"{day.day} {MONTH_NAMES[day.month - 1]}"


def _weeks(year: int, today: date) -> list[date]:
    """Lundis des semaines de la saison écoulées (jusqu'à aujourd'hui)."""

    start = date(year, 1, 1)
    end = min(date(year, 12, 31), today)
    monday = start - timedelta(days=start.weekday())
    weeks = []
    while monday <= end:
        weeks.append(monday)
        monday += timedelta(days=7)
    return weeks


def _change(current: float, previous: float) -> float | None:
    return (current - previous) / previous if previous > 0 else None


def build_season_review(
    *,
    year: int,
    today: date,
    runs: list[SeasonRun],
    previous_runs: list[SeasonRun],
    races: list[SeasonRace],
    other_minutes: float = 0.0,
    planned_sessions: int = 0,
    completed_sessions: int = 0,
    trail: bool = False,
    upcoming_races: int = 0,
) -> SeasonReview:
    totals = _totals(runs)
    previous = _totals(previous_runs) if previous_runs else None

    months = tuple(
        MonthVolume(
            month=month,
            label=MONTH_NAMES[month - 1],
            distance_km=round(sum(run.distance_km for run in runs if run.day.month == month), 1),
            elevation_gain_m=round(sum(run.elevation_gain_m for run in runs if run.day.month == month)),
        )
        for month in range(1, 13)
    )

    weeks = _weeks(year, today)
    active = {run.day - timedelta(days=run.day.weekday()) for run in runs}
    streak = best = 0
    for monday in weeks:
        streak = streak + 1 if monday in active else 0
        best = max(best, streak)
    active_weeks = sum(1 for monday in weeks if monday in active)

    records: list[SeasonRecord] = []
    if runs:
        longest = max(runs, key=lambda run: run.distance_km)
        records.append(SeasonRecord("Plus longue sortie", f"{longest.distance_km:.1f} km".replace(".", ","), longest.name, longest.day))
        climb = max(runs, key=lambda run: run.elevation_gain_m)
        if climb.elevation_gain_m > 0:
            records.append(SeasonRecord("Plus gros dénivelé", f"{_number(climb.elevation_gain_m)} m D+", climb.name, climb.day))
        duration = max(runs, key=lambda run: run.minutes)
        records.append(SeasonRecord("Plus longue durée", _hours(duration.minutes), duration.name, duration.day))

    headline = _headline(year, totals, previous, races)
    highlights = _highlights(totals, previous, months, active_weeks, len(weeks), best, races, planned_sessions, completed_sessions)
    advice = _advice(
        totals, previous, active_weeks, len(weeks), races, planned_sessions, completed_sessions, trail, upcoming_races
    )

    return SeasonReview(
        year=year,
        totals=totals,
        previous=previous,
        months=months,
        active_weeks=active_weeks,
        elapsed_weeks=len(weeks),
        longest_streak_weeks=best,
        records=tuple(records),
        races=tuple(sorted(races, key=lambda race: race.day)),
        other_minutes=round(other_minutes),
        planned_sessions=planned_sessions,
        completed_sessions=completed_sessions,
        headline=headline,
        highlights=highlights,
        advice=advice,
    )


def _headline(year: int, totals: SeasonTotals, previous: SeasonTotals | None, races: list[SeasonRace]) -> str:
    if totals.count == 0:
        return f"Pas encore de course à pied enregistrée en {year}."
    text = f"{year} : {_number(totals.distance_km)} km et {_number(totals.elevation_gain_m)} m de D+ en {totals.count} sorties"
    if races:
        text += f", {len(races)} course{'s' if len(races) > 1 else ''} terminée{'s' if len(races) > 1 else ''}"
    change = _change(totals.distance_km, previous.distance_km) if previous else None
    if change is not None and change >= 0.05:
        text += f" (+{change:.0%} de volume)".replace("%", " %")
    elif change is not None and change <= -0.05:
        text += f" ({change:.0%} de volume)".replace("%", " %")
    return text + "."


def _highlights(
    totals: SeasonTotals,
    previous: SeasonTotals | None,
    months: tuple[MonthVolume, ...],
    active_weeks: int,
    elapsed_weeks: int,
    streak: int,
    races: list[SeasonRace],
    planned: int,
    completed: int,
) -> tuple[str, ...]:
    if totals.count == 0:
        return ()
    items: list[str] = []
    busiest = max(months, key=lambda month: month.distance_km)
    if busiest.distance_km > 0:
        items.append(f"Mois le plus chargé : {busiest.label} ({_number(busiest.distance_km)} km).")
    if elapsed_weeks:
        items.append(
            f"Régularité : {active_weeks} semaines avec au moins une sortie sur {elapsed_weeks}"
            f", meilleure série de {streak} semaine{'s' if streak > 1 else ''} d'affilée."
        )
    items.append(f"Temps de course : {_hours(totals.minutes)}, soit {_hours(totals.minutes / max(elapsed_weeks, 1))} par semaine en moyenne.")
    if previous and previous.count:
        change = _change(totals.elevation_gain_m, previous.elevation_gain_m)
        if change is not None and abs(change) >= 0.15:
            direction = "de plus" if change > 0 else "de moins"
            items.append(f"Dénivelé : {abs(change):.0%} {direction} que l'an dernier.".replace("%", " %"))
    if planned:
        items.append(f"Séances du coach réalisées : {completed} sur {planned} ({completed / planned:.0%}).".replace("%)", " %)"))
    if races:
        longest = max(races, key=lambda race: race.distance_km or 0)
        if longest.distance_km:
            items.append(f"Course la plus longue : {longest.name} ({_number(longest.distance_km)} km).")
    return tuple(items)


def _advice(
    totals: SeasonTotals,
    previous: SeasonTotals | None,
    active_weeks: int,
    elapsed_weeks: int,
    races: list[SeasonRace],
    planned: int,
    completed: int,
    trail: bool,
    upcoming_races: int = 0,
) -> tuple[str, ...]:
    if totals.count == 0:
        return ("Commence par deux ou trois sorties faciles par semaine : la régularité prime sur le volume.",)
    items: list[str] = []
    regularity = active_weeks / elapsed_weeks if elapsed_weeks else 1.0
    if regularity < _REGULARITY_TARGET:
        items.append(
            "La régularité est ton premier levier : vise au moins une sortie chaque semaine, "
            "même courte, plutôt que des blocs suivis de longues coupures."
        )
    change = _change(totals.distance_km, previous.distance_km) if previous and previous.count else None
    if change is not None and change > _FAST_GROWTH:
        items.append(
            f"Ton volume a augmenté de {change:.0%} : la saison prochaine, consolide ce niveau "
            "avant d'en rajouter, pour limiter le risque de blessure.".replace("%", " %")
        )
    elif change is not None and change < -_FAST_GROWTH:
        items.append(
            "Ton volume a nettement baissé : reprends progressivement, environ 10 % de plus "
            "par semaine au maximum, avec une semaine plus légère toutes les 3 à 4 semaines."
        )
    if planned and completed / planned < _COMPLIANCE_TARGET:
        items.append(
            "Une partie des séances prévues n'a pas été faite : déclare tes vraies disponibilités "
            "dans le profil pour que le coach prévoie un programme tenable."
        )
    if trail and totals.distance_km and totals.elevation_gain_m / totals.distance_km < _TRAIL_ELEVATION_PER_KM:
        items.append(
            "Pour tes trails, ajoute du dénivelé : sorties vallonnées, séances de côte et de descente."
        )
    if not races and not upcoming_races:
        items.append("Fixe-toi une course objectif : le coach construira toute la préparation autour.")
    if not items:
        items.append("Belle saison, équilibrée et régulière : garde la même progression pour la suivante.")
    return tuple(items)
