"""Sommeil avant une course : les trois dernières nuits, puis la nuit d'avant.

Règles pures, déterministes. Les montres donnent la durée du sommeil, pas l'heure du
coucher : le plan part de la durée habituelle (médiane des 30 dernières nuits, 8 h sans
assez de mesures) et de l'heure du réveil du jour J (30 min avant le premier repas).

- Trois et deux nuits avant : 30 minutes de plus que d'habitude (dormir un peu plus les
  jours d'avant aide, une mauvaise dernière nuit compte alors beaucoup moins).
- La nuit d'avant : un coucher conseillé = réveil − durée habituelle − 15 min pour
  s'endormir. Une nuit agitée la veille est normale, sans effet sur la course.

Chaque nuit passée affiche le sommeil mesuré par la montre (relevé du matin).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from statistics import median

DEFAULT_SLEEP_MINUTES = 8 * 60
MIN_NIGHTS_FOR_USUAL = 10
EXTRA_MINUTES = 30
FALL_ASLEEP_MINUTES = 15
WAKE_BEFORE_MEAL_MINUTES = 30
WAKE_BEFORE_START_MINUTES = 3 * 60


@dataclass(frozen=True, slots=True)
class SleepNight:
    morning: date
    label: str
    target_minutes: int
    advice: str
    bedtime: time | None = None
    measured_minutes: int | None = None
    score: float | None = None


@dataclass(frozen=True, slots=True)
class RaceSleepPlan:
    usual_minutes: int
    usual_measured: bool
    wake_at: time
    nights: tuple[SleepNight, ...]


def usual_sleep_minutes(recent_seconds: list[int]) -> tuple[int, bool]:
    values = [value for value in recent_seconds if value and value >= 3 * 3600]
    if len(values) < MIN_NIGHTS_FOR_USUAL:
        return DEFAULT_SLEEP_MINUTES, False
    return int(round(median(values) / 60 / 5) * 5), True


def wake_time(start: time, first_meal: time | None) -> time:
    anchor = datetime.combine(date(2000, 1, 2), first_meal or start)
    minutes = WAKE_BEFORE_MEAL_MINUTES if first_meal else WAKE_BEFORE_START_MINUTES
    return (anchor - timedelta(minutes=minutes)).time()


def hours(minutes: int) -> str:
    whole, rest = divmod(minutes, 60)
    return f"{whole} h {rest:02d}" if rest else f"{whole} h"


def clock(moment: time) -> str:
    return f"{moment.hour} h {moment.minute:02d}" if moment.minute else f"{moment.hour} h"


def build_sleep_plan(
    *, race_date: date, start: time, first_meal: time | None, recent_seconds: list[int],
    measured: dict[date, tuple[int | None, float | None]],
) -> RaceSleepPlan:
    usual, from_watch = usual_sleep_minutes(recent_seconds)
    wake = wake_time(start, first_meal)
    nights: list[SleepNight] = []
    for before, label in ((2, "Trois nuits avant"), (1, "Deux nuits avant")):
        morning = race_date - timedelta(days=before)
        seconds, score = measured.get(morning, (None, None))
        nights.append(SleepNight(
            morning=morning, label=label, target_minutes=usual + EXTRA_MINUTES,
            advice="Couche-toi 30 min plus tôt que d'habitude.",
            measured_minutes=round(seconds / 60) if seconds else None, score=score,
        ))
    bed = (datetime.combine(race_date, wake) - timedelta(minutes=usual + FALL_ASLEEP_MINUTES)).time()
    seconds, score = measured.get(race_date, (None, None))
    nights.append(SleepNight(
        morning=race_date, label="La nuit d'avant", target_minutes=usual,
        advice=(
            f"Réveil à {clock(wake)}, pour {hours(usual)} de sommeil. Si tu dors mal, ce n'est pas grave : "
            "le stress de la veille est normal, ce sont les nuits d'avant qui comptent."
        ),
        bedtime=bed, measured_minutes=round(seconds / 60) if seconds else None, score=score,
    ))
    return RaceSleepPlan(usual_minutes=usual, usual_measured=from_watch, wake_at=wake, nights=tuple(nights))
