"""Bilan du mois écoulé, envoyé en notification début de mois.

Chiffres de course à pied (volume, D+, sorties, durée), comparaison avec
le mois précédent, plus longue sortie, courses terminées et autres
sports. Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass

# « Bilan de novembre », « Bilan d'octobre » : préfixes servant aussi à
# repérer un bilan déjà envoyé.
MONTHLY_TITLE_PREFIXES = ("Bilan de ", "Bilan d'")
MONTH_NAMES = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)
# Variation de volume jugée notable.
_NOTABLE_CHANGE = 0.10


@dataclass(frozen=True, slots=True)
class MonthRunning:
    distance_km: float
    elevation_gain_m: float
    minutes: float
    count: int
    longest_km: float | None = None
    longest_name: str | None = None


@dataclass(frozen=True, slots=True)
class FinishedRace:
    name: str
    time_minutes: int | None


@dataclass(frozen=True, slots=True)
class MonthlySummary:
    title: str
    body: str
    url: str = "/health"


def _hours(minutes: float) -> str:
    total = int(round(minutes))
    hours, rest = divmod(total, 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h" if rest == 0 else f"{hours} h {rest:02d}"


def _number(value: float) -> str:
    return f"{value:,.0f}".replace(",", " ")


def build_monthly_summary(
    *,
    month: int,
    current: MonthRunning,
    previous: MonthRunning | None,
    races: tuple[FinishedRace, ...] = (),
    other_minutes: float = 0.0,
) -> MonthlySummary | None:
    """Bilan du mois, ou None sans aucune activité."""

    if current.count == 0 and not races and other_minutes <= 0:
        return None

    name = MONTH_NAMES[month - 1]
    prefix = MONTHLY_TITLE_PREFIXES[1] if name[0] in "aeiouéè" else MONTHLY_TITLE_PREFIXES[0]
    previous_name = MONTH_NAMES[(month - 2) % 12]
    parts: list[str] = []

    if current.count:
        title = f"{prefix}{name} : {_number(current.distance_km)} km"
        sentence = (
            f"{_number(current.distance_km)} km et {_number(current.elevation_gain_m)} m de D+ "
            f"en {current.count} sortie{'s' if current.count > 1 else ''} ({_hours(current.minutes)})"
        )
        if previous is not None and previous.distance_km > 0:
            change = current.distance_km / previous.distance_km - 1
            if abs(change) >= _NOTABLE_CHANGE:
                sentence += f", {change:+.0%} de volume par rapport à {previous_name}".replace("%", " %")
            else:
                sentence += f", volume stable par rapport à {previous_name}"
        parts.append(sentence + ".")
        if current.longest_km:
            longest = f"Plus longue sortie : {current.longest_km:.0f} km".replace(".", ",")
            if current.longest_name:
                longest += f" ({current.longest_name})"
            parts.append(longest + ".")
    else:
        title = f"{prefix}{name}"
        parts.append("Aucune sortie de course à pied ce mois-ci.")

    for race in races:
        finished = f"Course : {race.name}"
        if race.time_minutes:
            finished += f" en {_hours(race.time_minutes)}"
        parts.append(finished + ".")

    if other_minutes >= 30:
        parts.append(f"Autres sports : {_hours(other_minutes)}.")

    return MonthlySummary(title=title, body=" ".join(parts))
