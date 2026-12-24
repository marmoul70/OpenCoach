"""Prédictions de temps COROS (5 km, 10 km, semi, marathon) jour par jour.

COROS ne garde pas l'historique des prédictions : seules celles relevées chaque jour
depuis le 2026-12-08 existent (bilans ``fitness_assessment``). Rien n'est recalculé.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

DISTANCES = (("5k", "5 km"), ("10k", "10 km"), ("half_marathon", "Semi"), ("marathon", "Marathon"))
MIN_POINTS = 2
# Un écart plus petit n'est que du bruit de calcul de la montre.
NOTEWORTHY_SECONDS = {"5k": 10, "10k": 20, "half_marathon": 45, "marathon": 90}


def seconds_text(seconds: int) -> str:
    seconds = abs(int(round(seconds)))
    hours, rest = divmod(seconds, 3600)
    minutes, secs = divmod(rest, 60)
    if hours:
        return f"{hours} h {minutes:02d}"
    if minutes:
        return f"{minutes} min {secs:02d}" if secs else f"{minutes} min"
    return f"{secs} s"


def prediction_message(points: list[dict[str, Any]]) -> str | None:
    """Une phrase sur l'évolution du 10 km (sinon du 5 km) depuis le premier relevé."""
    for key, label in (("10k", "10 km"), ("5k", "5 km")):
        values = [(point["day"], point[key]) for point in points if point.get(key)]
        if len(values) < MIN_POINTS:
            continue
        (first_day, first), (_, last) = values[0], values[-1]
        change = last - first
        since = f"depuis le {first_day.day} {_MONTHS[first_day.month - 1]}"
        if abs(change) < NOTEWORTHY_SECONDS[key]:
            return f"Tes prédictions sont stables {since} : ta forme se maintient."
        if change < 0:
            return f"Ton {label} prédit a gagné {seconds_text(change)} {since} : ta forme progresse."
        return (
            f"Ton {label} prédit a perdu {seconds_text(change)} {since}. Normal après une coupure ou une "
            "période plus légère ; la montre suit surtout tes séances rapides."
        )
    return None


_MONTHS = ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre")


def race_predictions(db: Session, athlete_profile_id: UUID, *, today: date, days: int = 365) -> dict[str, Any]:
    from opencoach.database.models import CorosDailyData

    rows = db.scalars(
        select(CorosDailyData)
        .where(
            CorosDailyData.athlete_profile_id == athlete_profile_id,
            CorosDailyData.category == "fitness_assessment",
            CorosDailyData.metric_date >= today - timedelta(days=days),
            CorosDailyData.metric_date <= today,
        )
        .order_by(CorosDailyData.metric_date)
    ).all()
    by_day: dict[date, dict[str, Any]] = {}
    for row in rows:
        payload = row.payload if isinstance(row.payload, dict) else {}
        predictions = payload.get("predictions") or {}
        values = {key: int(predictions[key]) for key, _ in DISTANCES if isinstance(predictions.get(key), (int, float)) and predictions[key] > 0}
        if values:
            by_day[row.metric_date] = {"day": row.metric_date, **values}
    points = [by_day[day] for day in sorted(by_day)]
    return {"points": points, "message": prediction_message(points)}
