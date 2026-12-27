"""« Comment j'ai construit ta semaine » : quand des jours manquent (règles pures).

Une fête, une absence ou un arrêt retirent des jours d'entraînement : le coach
garde alors les séances qui comptent le plus et en écarte d'autres. Cette note
le dit simplement, d'après des faits sûrs : jours habituels, jours perdus et
séances réellement prévues.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from opencoach.planning.holidays import holiday_name

STRENGTH_TYPES = frozenset({"strength_lower_body", "strength_core"})
EASY_TYPES = frozenset({"aerobic_easy", "recovery"})
_DAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_NUMBERS = {1: "un", 2: "deux", 3: "trois", 4: "quatre", 5: "cinq", 6: "six", 7: "sept"}


@dataclass(frozen=True, slots=True)
class LostDay:
    day: date
    # « holiday », « absence » ou « stop ».
    reason: str


@dataclass(frozen=True, slots=True)
class PlannedSession:
    type: str
    title: str


def week_shape_note(
    *,
    usual_weekdays: tuple[int, ...],
    usual_sessions: int,
    lost: tuple[LostDay, ...],
    sessions: tuple[PlannedSession, ...],
    reduced_by_athlete: bool = False,
) -> str | None:
    """Explication du coach, ou None si la semaine a sa forme habituelle."""

    lost_usual = sorted(
        (item for item in lost if item.day.weekday() in usual_weekdays),
        key=lambda item: item.day,
    )
    if reduced_by_athlete or not lost_usual or not sessions or not usual_weekdays:
        return None
    if len(sessions) >= usual_sessions:
        return None
    usual = len(set(usual_weekdays))
    left = max(usual - len(lost_usual), 0)

    parts = [f"{_why(lost_usual)} : il t'en reste {_count(left)} au lieu de {_count(usual)} cette semaine."]
    parts.append(f"J'ai gardé les séances qui comptent le plus : {_listing([item.title.lower() for item in sessions])}.")
    dropped = []
    if not any(item.type in STRENGTH_TYPES for item in sessions):
        dropped.append("le renfo")
    if not any(item.type in EASY_TYPES for item in sessions):
        dropped.append("les footings faciles")
    if dropped:
        verb = "sautent" if len(dropped) > 1 or dropped[0].startswith("les") else "saute"
        parts.append(f"{_listing(dropped).capitalize()} {verb} cette fois, sans rien à rattraper.")
    if "le renfo" in dropped:
        parts.append("Envie d'un renfo quand même ? Crée-le depuis la page Renfo : il ne compte pas dans la charge.")
    return " ".join(parts)


def _why(lost: list[LostDay]) -> str:
    if all(item.reason == "holiday" for item in lost):
        names = [_holiday(item.day) for item in lost]
        if len(names) == 1:
            return f"{names[0][0].upper()}{names[0][1:]} tombe sur un de tes jours d'entraînement"
        return f"{_listing(names).capitalize()} tombent sur tes jours d'entraînement"
    if all(item.reason == "stop" for item in lost):
        return "Ton arrêt couvre une partie de la semaine"
    if all(item.reason == "absence" for item in lost):
        return "Ton absence couvre une partie de la semaine"
    return "Des jours d'entraînement tombent cette semaine (fête, absence ou arrêt)"


def _holiday(day: date) -> str:
    name = holiday_name(day)
    if name == "Nouvel An":
        return "le 1er janvier"
    if name == "Noël":
        return "Noël"
    return f"le {_DAYS[day.weekday()]} {day.day}"


def _count(value: int) -> str:
    return _NUMBERS.get(value, str(value))


def _listing(items: list[str]) -> str:
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " et " + items[-1]
