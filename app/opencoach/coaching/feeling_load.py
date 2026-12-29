"""Ressenti du check-in face à la charge d'entraînement.

Lecture déterministe des dernières semaines : l'énergie (cœurs) ou le
bien-être (étoiles) baissent-ils alors que la charge monte ? Une seule
remarque, la plus importante, ou aucune si rien ne ressort.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from statistics import mean

# Baisse moyenne (en points sur 5) jugée nette.
RATING_DROP = 0.8
# Hausse de charge (7 derniers jours / moyenne hebdo des 3 semaines d'avant).
LOAD_RISE = 1.2
RECENT_DAYS = 5
MIN_RECENT_ANSWERS = 3
MIN_BASELINE_ANSWERS = 4


@dataclass(frozen=True)
class FeelingLoadDay:
    day: date
    load: float
    energy: int | None
    wellness: int | None


def _fmt(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def _drop(days: list[FeelingLoadDay], key: str) -> tuple[float, float] | None:
    """(moyenne récente, moyenne d'avant) si la note a nettement baissé."""

    recent = [getattr(d, key) for d in days[-RECENT_DAYS:] if getattr(d, key) is not None]
    before = [getattr(d, key) for d in days[:-RECENT_DAYS] if getattr(d, key) is not None]
    if len(recent) < MIN_RECENT_ANSWERS or len(before) < MIN_BASELINE_ANSWERS:
        return None
    now, usual = mean(recent), mean(before)
    return (now, usual) if usual - now >= RATING_DROP else None


def _load_rise(days: list[FeelingLoadDay]) -> float | None:
    """Hausse relative de la charge des 7 derniers jours, si elle est nette."""

    if len(days) < 28:
        return None
    last_week = sum(d.load for d in days[-7:])
    usual_week = sum(d.load for d in days[-28:-7]) / 3
    if usual_week <= 0:
        return None
    ratio = last_week / usual_week
    return ratio - 1 if ratio >= LOAD_RISE else None


def feeling_load_attention(days: list[FeelingLoadDay]) -> bool:
    """Énergie ou bien-être en baisse face à l'habitude : la remarque est à surveiller (orange)."""

    return bool(_drop(days, "energy") or _drop(days, "wellness"))


def feeling_load_insight(days: list[FeelingLoadDay]) -> str | None:
    """Remarque du coach sur le ressenti et la charge (``days`` du plus ancien au plus récent)."""

    energy = _drop(days, "energy")
    wellness = _drop(days, "wellness")
    rise = _load_rise(days)
    rise_text = f"+{round(rise * 100)} %" if rise is not None else ""

    if energy and rise is not None:
        return (
            f"Ton énergie baisse depuis quelques jours ({_fmt(energy[0])} contre {_fmt(energy[1])} "
            f"d'habitude) alors que ta charge monte ({rise_text} sur 7 jours) : garde une journée facile."
        )
    if wellness and rise is not None:
        return (
            f"Ton bien-être baisse ({_fmt(wellness[0])} contre {_fmt(wellness[1])} d'habitude) alors que "
            f"ta charge monte ({rise_text} sur 7 jours) : surveille les douleurs avant d'en rajouter."
        )
    if energy:
        return (
            f"Ton énergie baisse ces derniers jours ({_fmt(energy[0])} contre {_fmt(energy[1])} d'habitude) "
            "sans hausse de charge : sommeil, stress ou début de maladie ?"
        )
    if wellness:
        return (
            f"Ton bien-être baisse ces derniers jours ({_fmt(wellness[0])} contre {_fmt(wellness[1])} "
            "d'habitude) : note bien où tu as mal dans le check-in."
        )
    answered = [d for d in days[-7:] if d.energy is not None]
    if rise is not None and len(answered) >= MIN_RECENT_ANSWERS and mean(d.energy for d in answered) >= 3.5:
        return f"Ta charge monte ({rise_text} sur 7 jours) et ton énergie suit : tu assimiles bien."
    return None
