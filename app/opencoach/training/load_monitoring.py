"""Suivi de la charge : rapport aigu / chronique (ACWR) et monotonie.

Règles pures, sans base ni réseau.

- ACWR = charge aiguë (ATL, 7 jours) / charge chronique (CTL, 42 jours) :
  un repère de rythme (0,8 à 1,3 habituel, au-delà de 1,5 hausse rapide,
  Gabbett 2016), pas un prédicteur de blessure : le lien est contesté
  (Impellizzeri 2020-2021) et n'apparaît pas chez les coureurs (Nielsen,
  BJSM 2025). Le vrai garde-fou est la sortie par sortie : jamais plus de
  15 % au-dessus de la plus longue des 30 derniers jours (planning).
- Monotonie (Foster 1998) = charge moyenne par jour / écart-type sur
  7 jours : au-delà de 2, les jours se ressemblent trop (pas assez de
  jours faciles) ; contrainte = charge de la semaine × monotonie.
- Garde-fou du planning : une semaine prévue ne dépasse pas 1,3 fois la
  moyenne des quatre dernières semaines (reprise après une coupure).
"""

from __future__ import annotations

from dataclasses import dataclass
from statistics import mean, pstdev

ACWR_LOW = 0.8
ACWR_HIGH = 1.3
ACWR_DANGER = 1.5
MONOTONY_HIGH = 2.0
# Semaine prévue : au plus 1,3 fois la moyenne des 4 dernières semaines.
WEEK_TO_CHRONIC_MAX = 1.3
# En dessous, l'historique est trop mince pour plafonner.
MIN_CHRONIC_WEEKLY_MINUTES = 60.0


@dataclass(frozen=True, slots=True)
class LoadMonitoring:
    acwr: float | None
    acwr_level: str  # low, ok, high, danger, unknown
    monotony: float | None
    monotony_high: bool
    strain: float | None
    message: str


def acwr(atl: float | None, ctl: float | None) -> float | None:
    if atl is None or ctl is None or ctl <= 0:
        return None
    return round(atl / ctl, 2)


def acwr_level(value: float | None) -> str:
    if value is None:
        return "unknown"
    if value > ACWR_DANGER:
        return "danger"
    if value > ACWR_HIGH:
        return "high"
    if value < ACWR_LOW:
        return "low"
    return "ok"


def monotony(daily_loads: list[float]) -> float | None:
    """Monotonie sur 7 jours (jours de repos compris, à 0)."""

    if len(daily_loads) < 7 or sum(daily_loads) <= 0:
        return None
    spread = pstdev(daily_loads)
    if spread <= 0:
        return None
    return round(mean(daily_loads) / spread, 2)


def assess_load(
    *,
    atl: float | None,
    ctl: float | None,
    last_7_daily_loads: list[float],
) -> LoadMonitoring:
    ratio = acwr(atl, ctl)
    level = acwr_level(ratio)
    mono = monotony(last_7_daily_loads)
    strain = round(sum(last_7_daily_loads) * mono) if mono is not None else None
    high_mono = mono is not None and mono > MONOTONY_HIGH
    if level == "danger":
        message = (
            "Ta charge des 7 derniers jours monte beaucoup plus vite que ton "
            "habitude. Si tu sens de la fatigue ou une gêne, garde les "
            "prochains jours faciles."
        )
    elif level == "high":
        message = (
            "Charge en hausse rapide : c'est le moment de bien dormir et de "
            "garder les footings vraiment faciles."
        )
    elif level == "low":
        message = (
            "Charge plus basse que ton habitude : la forme se garde, la "
            "reprise se fera par paliers."
        )
    elif level == "ok":
        message = "Charge qui progresse au bon rythme par rapport à ton habitude."
    else:
        message = "Pas encore assez de données pour comparer ta charge à ton habitude."
    if high_mono:
        message += (
            " Tes jours se ressemblent trop : alterne vraiment les jours "
            "durs et les jours faciles."
        )
    return LoadMonitoring(
        acwr=ratio,
        acwr_level=level,
        monotony=mono,
        monotony_high=high_mono,
        strain=strain,
        message=message,
    )


def week_cap_minutes(chronic_weekly_minutes: float | None) -> float | None:
    """Plafond d'une semaine prévue d'après les 4 dernières semaines."""

    if chronic_weekly_minutes is None or chronic_weekly_minutes < MIN_CHRONIC_WEEKLY_MINUTES:
        return None
    return float(int(chronic_weekly_minutes * WEEK_TO_CHRONIC_MAX / 5) * 5)
