"""Forme prévue jusqu'au jour d'une course (règles pures).

La forme de fond (CTL, moyenne de la charge sur 42 jours) et la fatigue
(ATL, sur 7 jours) suivent la même formule que la montre : chaque jour,
elles se rapprochent de la charge du jour, d'1/42 et d'1/7 de l'écart. La
fraîcheur du jour J (TSB) est l'écart CTL − ATL au matin de la course.

Les charges à venir viennent des séances déjà prévues ; au-delà, du temps
visé par la trajectoire, réparti sur les jours d'entraînement du profil.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

CTL_DAYS = 42
ATL_DAYS = 7

# Part de la semaine réservée à la sortie longue quand les séances ne sont
# pas encore prévues : environ un tiers du temps, comme dans les programmes.
LONG_RUN_SHARE = 0.35


@dataclass(frozen=True, slots=True)
class FormPoint:
    day: date
    ctl: float
    atl: float
    projected: bool

    @property
    def tsb(self) -> float:
        return self.ctl - self.atl


@dataclass(frozen=True, slots=True)
class RaceDayVerdict:
    level: str  # good, fresh, tired, too_fresh
    title: str
    text: str


def project(
    *,
    start: date,
    ctl: float,
    atl: float,
    loads: dict[date, float],
    until: date,
) -> list[FormPoint]:
    """Forme de chaque jour après ``start`` jusqu'à ``until`` compris."""

    points: list[FormPoint] = []
    day = start + timedelta(days=1)
    while day <= until:
        load = loads.get(day, 0.0)
        ctl += (load - ctl) / CTL_DAYS
        atl += (load - atl) / ATL_DAYS
        points.append(FormPoint(day=day, ctl=ctl, atl=atl, projected=True))
        day += timedelta(days=1)
    return points


def spread_week(
    *,
    week_start: date,
    minutes: float,
    load_per_minute: float,
    training_weekdays: tuple[int, ...],
    skip: set[date] = frozenset(),
) -> dict[date, float]:
    """Répartit le temps d'une semaine future sur ses jours d'entraînement.

    Le dernier jour de la semaine porte la sortie longue. Un jour à sauter
    (absence, course) ne reçoit rien : la charge n'est pas reportée.
    """

    weekdays = sorted(set(training_weekdays)) or [1, 3, 6]
    days = [week_start + timedelta(days=w) for w in weekdays]
    if minutes <= 0 or load_per_minute <= 0:
        return {}
    total = minutes * load_per_minute
    if len(days) == 1:
        shares = {days[0]: total}
    else:
        long_day = days[-1]
        others = days[:-1]
        shares = {long_day: total * LONG_RUN_SHARE}
        for day in others:
            shares[day] = total * (1 - LONG_RUN_SHARE) / len(others)
    return {day: load for day, load in shares.items() if day not in skip}


def race_day_verdict(
    *,
    tsb: float,
    ctl_now: float,
    ctl_race: float,
    primary: bool,
    long_race: bool = False,
) -> RaceDayVerdict:
    """Ce que dit la fraîcheur prévue au matin de la course.

    Repères habituels (Coggan, TrainingPeaks) : une course importante se
    court frais, fraîcheur entre +5 et +25 ; au-delà, on perd de la forme.
    Une course longue (3 h et plus) supporte un affûtage plus marqué : +35.
    """

    fresh_limit = 35 if long_race else 25

    gained = round(ctl_race - ctl_now)
    if gained > 0:
        base = f"Ta forme de fond passerait de {round(ctl_now)} à {round(ctl_race)} d'ici là."
    elif gained < 0:
        base = (
            f"Ta forme de fond baisserait un peu ({round(ctl_now)} → {round(ctl_race)}) : "
            "c'est le prix de la fraîcheur."
        )
    else:
        base = f"Ta forme de fond resterait autour de {round(ctl_now)}."

    if not primary:
        if tsb < -20:
            return RaceDayVerdict(
                "tired",
                "Tu arriverais chargé",
                f"{base} Pour une course de préparation, un peu de fatigue est normal, "
                "mais là elle est marquée : pars prudemment.",
            )
        if tsb >= 5:
            return RaceDayVerdict(
                "good",
                "Frais pour cette course",
                f"{base} Ta fatigue aurait le temps de retomber : tu arriverais reposé, sans affûtage "
                "voulu pour une course de préparation. Profites-en, le travail reprend juste après.",
            )
        return RaceDayVerdict(
            "good",
            "Un peu de fatigue, c'est voulu",
            f"{base} Pour une course de préparation, arriver sans être tout à fait frais "
            "est normal : le travail continue.",
        )
    if tsb < -10:
        return RaceDayVerdict(
            "tired",
            "Tu arriverais encore fatigué",
            f"{base} La fatigue resterait plus haute que ta forme de fond le jour J : "
            "l'affûtage des dernières semaines doit être respecté.",
        )
    if tsb < 5:
        return RaceDayVerdict(
            "fresh",
            "Fraîcheur un peu juste",
            f"{base} Tu serais presque reposé : respecte bien l'affûtage, sans ajouter de séances.",
        )
    if tsb <= fresh_limit:
        return RaceDayVerdict(
            "good",
            "Frais pour le jour J",
            f"{base} Ta fatigue aurait le temps de retomber : tu arriverais en forme et reposé.",
        )
    return RaceDayVerdict(
        "too_fresh",
        "Très reposé",
        f"{base} Tu serais très frais, peut-être trop : garde les séances prévues "
        "pour ne pas perdre de rythme.",
    )
