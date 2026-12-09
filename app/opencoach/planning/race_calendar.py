"""Flux iCalendar (RFC 5545) des courses de l'athlète.

Uniquement les courses, pas les séances d'entraînement : un événement
sur la journée par course, avec distance, D+, priorité et objectif.
Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta

PRIORITY_LABELS = {
    "primary": "Objectif principal",
    "secondary": "Objectif secondaire",
    "training": "Course de préparation",
}
STATUS_LABELS = {
    "completed": "Terminée",
    "abandoned": "Abandon",
}


@dataclass(frozen=True, slots=True)
class CalendarRace:
    id: str
    name: str
    date: date
    location: str
    priority: str
    status: str
    distance_km: float
    elevation_gain_m: float | None
    target_time_minutes: int | None
    actual_time_minutes: int | None


def _escape(value: str) -> str:
    return (
        value.replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def _fold(line: str) -> str:
    """Lignes de 75 octets au plus, suite précédée d'une espace."""

    encoded = line.encode("utf-8")
    if len(encoded) <= 75:
        return line
    parts: list[str] = []
    current = ""
    limit = 75
    for char in line:
        if len((current + char).encode("utf-8")) > limit:
            parts.append(current)
            current = char
            limit = 74  # l'espace de continuation compte
        else:
            current += char
    parts.append(current)
    return "\r\n ".join(parts)


def _duration(minutes: int) -> str:
    hours, rest = divmod(minutes, 60)
    return f"{hours} h {rest:02d}" if hours else f"{rest} min"


def _description(race: CalendarRace) -> str:
    lines = [PRIORITY_LABELS.get(race.priority, race.priority)]
    figures = f"{race.distance_km:g} km".replace(".", ",")
    if race.elevation_gain_m:
        figures += f" · {race.elevation_gain_m:.0f} m D+"
    lines.append(figures)
    if race.status in STATUS_LABELS:
        result = STATUS_LABELS[race.status]
        if race.actual_time_minutes:
            result += f" en {_duration(race.actual_time_minutes)}"
        lines.append(result)
    elif race.target_time_minutes:
        lines.append(f"Objectif : {_duration(race.target_time_minutes)}")
    lines.append("Agenda des courses OpenCoach")
    return "\n".join(lines)


def build_race_calendar(
    races: list[CalendarRace] | tuple[CalendarRace, ...],
    *,
    now: datetime,
) -> str:
    """Document iCalendar complet (fins de ligne CRLF)."""

    stamp = now.strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//OpenCoach//Courses//FR",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Courses OpenCoach",
        "X-WR-TIMEZONE:Europe/Paris",
        # Les applications d'agenda relisent le flux deux fois par jour.
        "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
        "X-PUBLISHED-TTL:PT12H",
    ]
    for race in sorted(races, key=lambda item: item.date):
        summary = race.name if race.status == "planned" else f"{race.name} ({STATUS_LABELS.get(race.status, race.status).lower()})"
        lines += [
            "BEGIN:VEVENT",
            f"UID:race-{race.id}@opencoach",
            f"DTSTAMP:{stamp}",
            f"DTSTART;VALUE=DATE:{race.date:%Y%m%d}",
            f"DTEND;VALUE=DATE:{race.date + timedelta(days=1):%Y%m%d}",
            f"SUMMARY:{_escape(summary)}",
            f"DESCRIPTION:{_escape(_description(race))}",
            "TRANSP:TRANSPARENT",
        ]
        if race.location:
            lines.append(f"LOCATION:{_escape(race.location)}")
        if race.status == "planned":
            # Rappel la veille à 18 h (événement sur la journée : -6 h).
            lines += [
                "BEGIN:VALARM",
                "ACTION:DISPLAY",
                f"DESCRIPTION:{_escape('Demain : ' + race.name)}",
                "TRIGGER:-PT6H",
                "END:VALARM",
            ]
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "\r\n".join(_fold(line) for line in lines) + "\r\n"
