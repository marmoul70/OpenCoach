"""Bilan de l'année : chiffres, régularité, temps forts, courses, conseils.

Fonctions pures : le service fournit les sorties et les courses déjà
dédoublonnées. Une année en cours est comparée à la précédente **à la même
date**, jamais à l'année entière. Règles déterministes, aucun appel à un
modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from opencoach.coaching.monthly_summary import MONTH_NAMES

# Hausse de volume au-delà de laquelle la progression est jugée rapide.
_FAST_GROWTH = 0.30
# En dessous, le volume est dit stable.
_NOTABLE_CHANGE = 0.05
_NOTABLE_CLIMB = 0.10
# Part des semaines actives sous laquelle la régularité est le levier n°1.
_REGULARITY_TARGET = 0.6
# Semaines de suite sans courir à partir desquelles on parle de coupure.
_LONG_GAP_WEEKS = 3
# Part des séances prévues réalisées jugée bonne.
_COMPLIANCE_TARGET = 0.8
_MIN_PLANNED_SESSIONS = 20
# D+ par km en dessous duquel un traileur manque de dénivelé.
_TRAIL_ELEVATION_PER_KM = 25
_MAX_ADVICE = 3


@dataclass(frozen=True, slots=True)
class SeasonRun:
    day: date
    name: str
    distance_km: float
    elevation_gain_m: float
    minutes: float
    provider: str = ""
    provider_activity_id: str = ""
    trail: bool = False


@dataclass(frozen=True, slots=True)
class SeasonRace:
    day: date
    name: str
    distance_km: float | None
    elevation_gain_m: float | None
    time_minutes: int | None
    id: str = ""
    status: str = "completed"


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
    provider: str = ""
    provider_activity_id: str = ""


@dataclass(frozen=True, slots=True)
class MonthVolume:
    month: int
    label: str
    distance_km: float
    elevation_gain_m: float
    minutes: float
    count: int
    # Même mois de l'année d'avant, entier ; None : rien d'enregistré.
    previous_distance_km: float | None = None
    longest: SeasonRecord | None = None


@dataclass(frozen=True, slots=True)
class SeasonWeek:
    monday: date
    # None : semaine pas encore commencée.
    distance_km: float | None


@dataclass(frozen=True, slots=True)
class SportShare:
    label: str
    minutes: float


@dataclass(frozen=True, slots=True)
class SeasonAdvice:
    title: str
    text: str


@dataclass(frozen=True, slots=True)
class SeasonReview:
    year: int
    # Vrai : l'année n'est pas finie, la comparaison s'arrête à aujourd'hui.
    in_progress: bool
    totals: SeasonTotals
    previous: SeasonTotals | None
    months: tuple[MonthVolume, ...]
    weeks: tuple[SeasonWeek, ...]
    # Kilomètres cumulés à la fin de chaque semaine depuis le 1er janvier.
    cumulative: tuple[float, ...]
    previous_cumulative: tuple[float, ...]
    active_weeks: int
    elapsed_weeks: int
    longest_streak_weeks: int
    streak_start: date | None
    streak_end: date | None
    records: tuple[SeasonRecord, ...]
    races: tuple[SeasonRace, ...]
    sports: tuple[SportShare, ...]
    planned_sessions: int
    completed_sessions: int
    headline: str
    coach_word: str
    advice: tuple[SeasonAdvice, ...]


def same_day_last_year(day: date) -> date:
    """Même date un an plus tôt (29 février : le 28)."""

    try:
        return day.replace(year=day.year - 1)
    except ValueError:
        return day.replace(year=day.year - 1, day=28)


def _totals(runs: list[SeasonRun]) -> SeasonTotals:
    return SeasonTotals(
        distance_km=round(sum(run.distance_km for run in runs), 1),
        elevation_gain_m=round(sum(run.elevation_gain_m for run in runs)),
        minutes=round(sum(run.minutes for run in runs)),
        count=len(runs),
    )


def format_number(value: float) -> str:
    return f"{value:,.0f}".replace(",", " ")


def format_hours(minutes: float) -> str:
    hours, rest = divmod(int(round(minutes)), 60)
    return f"{hours} h {rest:02d}" if hours else f"{rest} min"


def _percent(change: float) -> str:
    return f"{abs(change) * 100:.0f} %"


def _weeks(year: int, until: date) -> list[date]:
    """Lundis des semaines de l'année, jusqu'à la date donnée."""

    start = date(year, 1, 1)
    end = min(date(year, 12, 31), until)
    monday = start - timedelta(days=start.weekday())
    weeks = []
    while monday <= end:
        weeks.append(monday)
        monday += timedelta(days=7)
    return weeks


def _cumulative(runs: list[SeasonRun], year: int, until: date) -> tuple[float, ...]:
    """Total en fin de semaine, semaines comptées depuis le 1er janvier :
    les deux années se superposent jour pour jour."""

    start = date(year, 1, 1)
    end = min(date(year, 12, 31), until)
    if end < start:
        return ()
    count = (end - start).days // 7 + 1
    volumes = [0.0] * count
    for run in runs:
        index = (run.day - start).days // 7
        if 0 <= index < count and run.day <= end:
            volumes[index] += run.distance_km
    total = 0.0
    values = []
    for volume in volumes:
        total += volume
        values.append(round(total, 1))
    return tuple(values)


def _change(current: float, previous: float) -> float | None:
    return (current - previous) / previous if previous > 0 else None


def _record(label: str, value: str, run: SeasonRun) -> SeasonRecord:
    return SeasonRecord(label, value, run.name, run.day, run.provider, run.provider_activity_id)


def _kilometers(value: float) -> str:
    return f"{value:.1f} km".replace(".", ",")


def build_season_review(
    *,
    year: int,
    today: date,
    runs: list[SeasonRun],
    previous_runs: list[SeasonRun],
    races: list[SeasonRace],
    sports: list[SportShare] | None = None,
    fastest: SeasonRecord | None = None,
    planned_sessions: int = 0,
    completed_sessions: int = 0,
    trail: bool = False,
    upcoming_races: int = 0,
) -> SeasonReview:
    in_progress = year == today.year and today < date(year, 12, 31)
    until = same_day_last_year(today) if in_progress else date(year - 1, 12, 31)
    comparable = [run for run in previous_runs if run.day <= until]
    totals = _totals(runs)
    previous = _totals(comparable) if comparable else None

    mondays = _weeks(year, today)
    volumes: dict[date, float] = {}
    for run in runs:
        monday = run.day - timedelta(days=run.day.weekday())
        volumes[monday] = volumes.get(monday, 0.0) + run.distance_km
    weeks = tuple(
        SeasonWeek(monday, round(volumes.get(monday, 0.0), 1) if monday <= today else None)
        for monday in _weeks(year, date(year, 12, 31))
    )

    best_streak, streak_end = _longest(mondays, lambda monday: monday in volumes)
    # La semaine en cours n'est pas finie : elle ne compte pas comme une coupure.
    finished = [monday for monday in mondays if monday + timedelta(days=6) < today]
    first_run = min((run.day for run in runs), default=None)
    gap, gap_end = _longest(
        [monday for monday in finished if first_run and monday > first_run],
        lambda monday: monday not in volumes,
    )
    active_weeks = sum(1 for monday in mondays if monday in volumes)

    advice = _advice(
        year=year,
        totals=totals,
        previous=previous,
        regularity=active_weeks / len(mondays) if mondays else 1.0,
        gap_weeks=gap,
        gap_month=gap_end - timedelta(weeks=gap // 2) if gap_end else None,
        races=races,
        planned=planned_sessions,
        completed=completed_sessions,
        flat_trails=trail and _flat(runs),
        upcoming_races=upcoming_races,
    )

    return SeasonReview(
        year=year,
        in_progress=in_progress,
        totals=totals,
        previous=previous,
        months=_months(runs, previous_runs),
        weeks=weeks,
        cumulative=_cumulative(runs, year, today),
        previous_cumulative=_cumulative(previous_runs, year - 1, date(year - 1, 12, 31)) if previous_runs else (),
        active_weeks=active_weeks,
        elapsed_weeks=len(mondays),
        longest_streak_weeks=best_streak,
        streak_start=streak_end - timedelta(weeks=best_streak - 1) if streak_end else None,
        streak_end=streak_end,
        records=_records(runs, fastest),
        races=tuple(sorted(races, key=lambda race: race.day, reverse=True)),
        sports=tuple(sorted(sports or (), key=lambda item: -item.minutes)),
        planned_sessions=planned_sessions,
        completed_sessions=completed_sessions,
        headline=_headline(year, totals, races),
        coach_word=_coach_word(totals, previous, in_progress),
        advice=advice,
    )


def _longest(mondays: list[date], matches) -> tuple[int, date | None]:
    """Plus longue suite de semaines qui remplissent la condition, et sa fin."""

    best = current = 0
    end = None
    for monday in mondays:
        current = current + 1 if matches(monday) else 0
        if current > best:
            best, end = current, monday
    return best, end


def _flat(runs: list[SeasonRun]) -> bool:
    """Sorties trail trop plates pour préparer des courses en relief."""

    trails = [run for run in runs if run.trail]
    distance = sum(run.distance_km for run in trails)
    return not distance or sum(run.elevation_gain_m for run in trails) / distance < _TRAIL_ELEVATION_PER_KM


def _months(runs: list[SeasonRun], previous_runs: list[SeasonRun]) -> tuple[MonthVolume, ...]:
    months = []
    for month in range(1, 13):
        inside = [run for run in runs if run.day.month == month]
        before = [run for run in previous_runs if run.day.month == month]
        totals = _totals(inside)
        longest = max(inside, key=lambda run: run.distance_km, default=None)
        months.append(MonthVolume(
            month=month,
            label=MONTH_NAMES[month - 1],
            distance_km=totals.distance_km,
            elevation_gain_m=totals.elevation_gain_m,
            minutes=totals.minutes,
            count=totals.count,
            previous_distance_km=_totals(before).distance_km if previous_runs else None,
            longest=_record("Plus longue sortie", _kilometers(longest.distance_km), longest) if longest else None,
        ))
    return tuple(months)


def _records(runs: list[SeasonRun], fastest: SeasonRecord | None) -> tuple[SeasonRecord, ...]:
    if not runs:
        return ()
    longest = max(runs, key=lambda run: run.distance_km)
    records = [_record("Plus longue sortie", _kilometers(longest.distance_km), longest)]
    climb = max(runs, key=lambda run: run.elevation_gain_m)
    if climb.elevation_gain_m > 0:
        records.append(_record("Plus gros dénivelé", f"{format_number(climb.elevation_gain_m)} m", climb))
    if fastest is not None:
        records.append(fastest)
    else:
        duration = max(runs, key=lambda run: run.minutes)
        records.append(_record("Plus longue durée", format_hours(duration.minutes), duration))
    return tuple(records)


def _headline(year: int, totals: SeasonTotals, races: list[SeasonRace]) -> str:
    if totals.count == 0:
        return f"Pas encore de course à pied enregistrée en {year}."
    text = (
        f"{year} : {format_number(totals.distance_km)} km et {format_number(totals.elevation_gain_m)} m de D+ "
        f"en {totals.count} sortie{'s' if totals.count > 1 else ''}"
    )
    if races:
        text += f", {len(races)} course{'s' if len(races) > 1 else ''}"
    return text + "."


def _coach_word(totals: SeasonTotals, previous: SeasonTotals | None, in_progress: bool) -> str:
    """Une phrase sur l'année écoulée."""

    if totals.count == 0:
        return "La première sortie est la plus dure : commence court et facile."
    change = _change(totals.distance_km, previous.distance_km) if previous else None
    when = "à la même date" if in_progress else "sur l'année"
    if change is None:
        return "Première année enregistrée dans OpenCoach : elle servira de repère pour la suite."
    if change >= _NOTABLE_CHANGE:
        return f"Belle progression : {_percent(change)} de kilomètres en plus {when}."
    climb = _change(totals.elevation_gain_m, previous.elevation_gain_m)
    if climb is not None and climb >= _NOTABLE_CLIMB:
        volume = "Moins de kilomètres" if change <= -_NOTABLE_CHANGE else "Autant de kilomètres"
        return f"{volume}, mais {_percent(climb)} de dénivelé en plus : ton année a pris de la hauteur."
    if change <= -_NOTABLE_CHANGE:
        return f"Une année plus légère : {_percent(change)} de kilomètres en moins {when}."
    return "Une année solide : ton volume est resté stable."


def _advice(
    *,
    year: int,
    totals: SeasonTotals,
    previous: SeasonTotals | None,
    regularity: float,
    gap_weeks: int,
    gap_month: date | None,
    races: list[SeasonRace],
    planned: int,
    completed: int,
    flat_trails: bool,
    upcoming_races: int,
) -> tuple[SeasonAdvice, ...]:
    if totals.count == 0:
        return (SeasonAdvice(
            "Commence par la régularité",
            "Deux ou trois sorties faciles par semaine : elles comptent plus que le volume.",
        ),)
    items: list[SeasonAdvice] = []
    if regularity < _REGULARITY_TARGET:
        items.append(SeasonAdvice(
            "Cours chaque semaine",
            "La régularité est ton premier levier : une sortie même courte vaut mieux que de gros blocs suivis de coupures.",
        ))
    elif gap_weeks >= _LONG_GAP_WEEKS and gap_month is not None:
        items.append(SeasonAdvice(
            "Évite les longues coupures",
            f"Tu as passé {gap_weeks} semaines sans courir vers {MONTH_NAMES[gap_month.month - 1]}. Hors blessure, "
            "deux footings par semaine suffisent à garder ton niveau.",
        ))
    change = _change(totals.distance_km, previous.distance_km) if previous else None
    if change is not None and change > _FAST_GROWTH:
        items.append(SeasonAdvice(
            "Consolide avant d'ajouter",
            f"Ton volume a grimpé de {_percent(change)} : stabilise ce niveau pour limiter le risque de blessure.",
        ))
    elif change is not None and change < -_FAST_GROWTH:
        items.append(SeasonAdvice(
            "Remonte en douceur",
            "Ton volume a nettement baissé : environ 10 % de plus par semaine au maximum, avec une semaine légère sur quatre.",
        ))
    if planned >= _MIN_PLANNED_SESSIONS and completed / planned < _COMPLIANCE_TARGET:
        items.append(SeasonAdvice(
            "Ajuste tes disponibilités",
            f"{completed} séances du coach faites sur {planned} : indique tes vrais jours libres dans ton profil pour un "
            "programme tenable.",
        ))
    if flat_trails:
        items.append(SeasonAdvice(
            "Cherche du dénivelé",
            "Pour tes trails, ajoute des sorties vallonnées et des séances de côte et de descente.",
        ))
    if not races and not upcoming_races:
        items.append(SeasonAdvice(
            "Choisis une course",
            f"Avec un objectif en {year + 1}, le coach construit toute la préparation autour.",
        ))
    if not items:
        items.append(SeasonAdvice(
            "Garde le même cap",
            "Une année équilibrée et régulière : la même progression convient pour la suivante.",
        ))
    return tuple(items[:_MAX_ADVICE])
