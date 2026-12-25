"""Bilan mensuel complet (rapport à garder ou à partager en PDF).

Règles déterministes, aucun appel à un modèle de langage. Les données sont
rassemblées par ``services/monthly_report.py`` ; ici, on calcule les chiffres
comparés et les phrases du coach.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from opencoach.coaching.monthly_summary import MONTH_NAMES, FinishedRace, MonthRunning

_NOTABLE_VOLUME = 0.10
_NOTABLE_CTL = 3.0
_NOTABLE_RESTING_HR = 3.0
_NOTABLE_HRV_SHARE = 0.05
_SHORT_SLEEP_HOURS = 7.0
# En dessous, trop peu de séances prévues pour juger le suivi du programme.
_JUDGED_SESSIONS = 4


@dataclass(frozen=True, slots=True)
class Programme:
    done: int
    missed: int
    cancelled: int
    extra: int


@dataclass(frozen=True, slots=True)
class Wellness:
    resting_hr: float | None = None
    hrv: float | None = None
    sleep_hours: float | None = None
    ctl_start: float | None = None
    ctl_end: float | None = None


@dataclass(frozen=True, slots=True)
class NextRace:
    name: str
    days_left: int


@dataclass(frozen=True, slots=True)
class WeekVolume:
    week_start: str
    minutes: float
    distance_km: float


@dataclass(frozen=True, slots=True)
class MonthlyReport:
    year: int
    month: int
    title: str
    running: MonthRunning
    previous: MonthRunning | None
    other_minutes: float
    active_days: int
    weeks: tuple[WeekVolume, ...]
    programme: Programme
    completion_percent: int | None
    wellness: Wellness
    previous_wellness: Wellness
    races: tuple[FinishedRace, ...]
    highlights: tuple[str, ...] = field(default_factory=tuple)
    advice: tuple[str, ...] = field(default_factory=tuple)


def _km(value: float) -> str:
    return f"{value:,.0f}".replace(",", " ")


def _count(value: int, one: str, many: str) -> str:
    return f"{value} {one if value <= 1 else many}"


def _change(current: float, previous: float) -> float | None:
    return None if previous <= 0 else (current - previous) / previous


def month_title(year: int, month: int) -> str:
    name = MONTH_NAMES[month - 1]
    article = "d’" if name[0] in "aeiouéè" else "de "
    return f"Bilan {article}{name} {year}"


def build_monthly_report(
    *,
    year: int,
    month: int,
    running: MonthRunning,
    previous: MonthRunning | None,
    other_minutes: float,
    active_days: int,
    weeks: tuple[WeekVolume, ...],
    programme: Programme,
    wellness: Wellness,
    previous_wellness: Wellness,
    races: tuple[FinishedRace, ...] = (),
    next_race: NextRace | None = None,
) -> MonthlyReport:
    highlights: list[str] = []
    advice: list[str] = []
    previous_name = MONTH_NAMES[(month - 2) % 12]

    if running.count:
        line = f"{_km(running.distance_km)} km de course à pied en {running.count} sortie{'s' if running.count > 1 else ''}"
        change = _change(running.distance_km, previous.distance_km) if previous else None
        if change is not None and abs(change) >= _NOTABLE_VOLUME:
            line += f", {'+' if change > 0 else '−'}{abs(round(change * 100))} % par rapport à {previous_name}"
        highlights.append(line + ".")
    elif other_minutes > 0:
        highlights.append("Pas de course à pied ce mois-ci, mais d’autres sports.")
    else:
        highlights.append("Aucune activité enregistrée ce mois-ci.")

    planned = programme.done + programme.missed
    completion = round(100 * programme.done / planned) if planned >= _JUDGED_SESSIONS else None
    if planned and planned < _JUDGED_SESSIONS:
        highlights.append(f"Programme : {_count(programme.done, 'séance faite', 'séances faites')} sur {planned}.")
    elif planned:
        if completion >= 90:
            highlights.append(f"Programme suivi : {programme.done} séances faites sur {planned}.")
        elif completion >= 70:
            highlights.append(f"Programme bien suivi : {programme.done} séances sur {planned}.")
        else:
            highlights.append(f"{_count(programme.missed, 'séance manquée', 'séances manquées')} sur {planned} : le coach a gardé le même niveau plutôt que de progresser.")
            advice.append("Si le temps manque, dis-le au coach avec « Pas le temps de tout faire ? » : il retire des séances au lieu d’en laisser passer.")
    if programme.extra:
        highlights.append(f"{_count(programme.extra, 'séance', 'séances')} en plus du programme.")

    if active_days:
        per_week = active_days / max(1, len(weeks))
        if per_week < 2.5 and running.count:
            advice.append("Régularité : trois jours actifs par semaine font plus progresser que de grosses semaines isolées.")

    if wellness.ctl_start is not None and wellness.ctl_end is not None:
        delta = wellness.ctl_end - wellness.ctl_start
        if delta >= _NOTABLE_CTL:
            highlights.append(f"Forme en hausse : charge de fond {round(wellness.ctl_start)} → {round(wellness.ctl_end)}.")
        elif delta <= -_NOTABLE_CTL:
            highlights.append(f"Charge de fond en baisse : {round(wellness.ctl_start)} → {round(wellness.ctl_end)}.")

    if wellness.resting_hr is not None and previous_wellness.resting_hr is not None:
        if wellness.resting_hr - previous_wellness.resting_hr >= _NOTABLE_RESTING_HR:
            advice.append(f"FC de repos plus haute qu’en {previous_name} ({round(wellness.resting_hr)} contre {round(previous_wellness.resting_hr)} bpm) : soigne la récupération.")
    if wellness.hrv and previous_wellness.hrv:
        if (previous_wellness.hrv - wellness.hrv) / previous_wellness.hrv >= _NOTABLE_HRV_SHARE:
            advice.append("VFC plus basse que le mois d’avant : sommeil, stress et charge à surveiller.")
    if wellness.sleep_hours is not None and wellness.sleep_hours < _SHORT_SLEEP_HOURS:
        hours, minutes = divmod(round(wellness.sleep_hours * 60), 60)
        advice.append(f"Sommeil moyen de {hours} h {minutes:02d} : viser 7 à 9 h aide à encaisser l’entraînement.")

    for race in races:
        highlights.append(f"Course : {race.name}.")
    if next_race is not None:
        advice.append(f"Prochaine course : {next_race.name}, dans {next_race.days_left} jours.")
    if not advice:
        advice.append("Continue comme ça : le coach prépare la suite chaque dimanche.")

    return MonthlyReport(
        year=year,
        month=month,
        title=month_title(year, month),
        running=running,
        previous=previous,
        other_minutes=other_minutes,
        active_days=active_days,
        weeks=weeks,
        programme=programme,
        completion_percent=completion,
        wellness=wellness,
        previous_wellness=previous_wellness,
        races=races,
        highlights=tuple(highlights),
        advice=tuple(advice),
    )
