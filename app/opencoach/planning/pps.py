"""Pass Prévention Santé (PPS) de la FFA : validité et alertes.

Depuis le 15 janvier 2026, un majeur sans licence doit présenter un PPS pour
courir une course hors stade en France. Le titre coûte 5 €, se prend sur
pps.athle.fr et vaut **douze mois à compter de sa délivrance**, pour autant de
courses qu'on veut. Il doit être valable le jour de la course. Un report de
course ne prolonge pas sa validité.

Règles pures, sans base de données ni appel réseau.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

PPS_URL = "https://pps.athle.fr/"
PPS_PRICE_CENTS = 500
SOON_DAYS = 30
LAST_WEEK_DAYS = 7
# Une course non couverte est signalée quand elle approche.
RACE_NOTICE_DAYS = 60
# Après l'expiration, un seul message, et seulement s'il est récent.
EXPIRED_NOTICE_DAYS = 30

MONTHS = (
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
)


def readable_date(day: date) -> str:
    return f"{day.day if day.day > 1 else '1er'} {MONTHS[day.month - 1]} {day.year}"


def expires_on(issued_on: date) -> date:
    """Dernier jour de validité : la veille du même jour, un an plus tard."""

    try:
        anniversary = issued_on.replace(year=issued_on.year + 1)
    except ValueError:  # 29 février
        anniversary = date(issued_on.year + 1, 3, 1)
    return anniversary - timedelta(days=1)


@dataclass(frozen=True)
class UpcomingRace:
    id: str
    name: str
    date: date


@dataclass(frozen=True)
class PpsState:
    status: str  # "valid", "soon", "expired"
    expires_on: date
    days_left: int
    uncovered: tuple[UpcomingRace, ...]


def pps_state(issued_on: date, today: date, races: list[UpcomingRace]) -> PpsState:
    end = expires_on(issued_on)
    days_left = (end - today).days
    if days_left < 0:
        status = "expired"
    elif days_left <= SOON_DAYS:
        status = "soon"
    else:
        status = "valid"
    uncovered = tuple(sorted((race for race in races if race.date > end and race.date >= today), key=lambda race: race.date))
    return PpsState(status=status, expires_on=end, days_left=days_left, uncovered=uncovered)


@dataclass(frozen=True)
class PpsAlert:
    key: str
    title: str
    body: str


def pps_alert(state: PpsState, today: date, already_sent: set[str]) -> PpsAlert | None:
    """Le message à envoyer aujourd'hui, au plus un ; chacun ne part qu'une fois."""

    end = readable_date(state.expires_on)
    renew = "Renouvelle-le sur pps.athle.fr (5 €) : il doit être valable le jour de la course."
    candidates: list[PpsAlert] = []
    race = next((race for race in state.uncovered if (race.date - today).days <= RACE_NOTICE_DAYS), None)
    if race is not None:
        candidates.append(PpsAlert(
            key=f"race:{race.id}:{state.expires_on.isoformat()}",
            title=f"PPS à renouveler avant {race.name}"[:120],
            body=(
                f"{race.name} ({readable_date(race.date)}) tombe après la fin de ton PPS, "
                f"valable jusqu'au {end}. {renew}"
            ),
        ))
    if state.status == "expired" and -state.days_left <= EXPIRED_NOTICE_DAYS:
        candidates.append(PpsAlert(
            key=f"expired:{state.expires_on.isoformat()}",
            title="Ton PPS a expiré",
            body=(
                f"Ton PPS n'est plus valable depuis le {end}. Sans licence, il en faut un nouveau "
                "pour ta prochaine course hors stade : pps.athle.fr (5 €)."
            ),
        ))
    elif state.status == "soon":
        if state.days_left <= LAST_WEEK_DAYS:
            key, title = "week", "Ton PPS expire dans moins d'une semaine"
        else:
            key, title = "month", "Ton PPS expire bientôt"
        days = "demain" if state.days_left == 1 else "aujourd'hui" if state.days_left == 0 else f"dans {state.days_left} jours"
        candidates.append(PpsAlert(
            key=f"{key}:{state.expires_on.isoformat()}",
            title=title,
            body=f"Ton PPS est valable jusqu'au {end} ({days}). {renew}",
        ))
    return next((alert for alert in candidates if alert.key not in already_sent), None)
