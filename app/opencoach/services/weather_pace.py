"""Proposition d'allures selon la météo pour une séance proche : l'athlète la valide ou non."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Callable
from uuid import UUID

from sqlalchemy.orm import Session

from opencoach.coaching.personal_advice import WeatherSummary, prescription_pace_range, work_pace_range
from opencoach.coaching.weather_pace import (
    adjust_for_heat,
    pace_text,
    weather_pace_message,
    with_weather_paces,
    without_weather_paces,
)
from opencoach.database.models import AthleteProfile
from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
from opencoach.database.repositories import SqlTrainingSessionRepository
from opencoach.planning.sessions.watch_guidance import PACE_GUIDED_SESSION_TYPES

# Proposée le jour même et les deux jours d'avant : plus tôt, la prévision bouge trop.
HORIZON_DAYS = 2
_ON_WATCH = {"sent", "synced", "updated", "success", "pushed"}


@dataclass(frozen=True, slots=True)
class WeatherPaceProposal:
    status: str  # info | proposed | accepted | declined
    message: str
    temperature_c: int | None
    percent: float | None
    planned: tuple[str, str] | None
    adjusted: tuple[str, str] | None
    on_watch: bool


def _row(db: Session, athlete_profile_id: UUID, session_id: UUID) -> TrainingSessionModel:
    row = db.get(TrainingSessionModel, session_id)
    if row is None or row.athlete_profile_id != athlete_profile_id:
        raise LookupError("Séance introuvable.")
    return row


def on_watch(row: TrainingSessionModel) -> bool:
    return row.coros_workout_id is not None or (row.coros_sync_status or "") in _ON_WATCH


def _weather(db: Session, athlete_profile_id: UUID, session_date: date, today: date) -> WeatherSummary | None:
    from opencoach.coaching.personal_advice_context import _weather as load_weather

    profile = db.get(AthleteProfile, athlete_profile_id)
    if profile is None:
        return None
    return load_weather(profile, session_date=session_date, today=today, forecast_provider=None)


def weather_pace_proposal(
    db: Session,
    athlete_profile_id: UUID,
    session_id: UUID,
    *,
    today: date,
    weather_loader: Callable[[date], WeatherSummary | None] | None = None,
) -> WeatherPaceProposal | None:
    """Proposition pour la séance, ou None (pas une séance d'allure, trop loin, rien à dire)."""

    row = _row(db, athlete_profile_id, session_id)
    session = SqlTrainingSessionRepository(db).get_session(athlete_profile_id, session_id)
    if (
        session is None
        or row.status != "planned"
        or row.type not in PACE_GUIDED_SESSION_TYPES
        or not 0 <= (row.date - today).days <= HORIZON_DAYS
    ):
        return None
    state = (row.prescription or {}).get("weather_pace") or {}
    if state.get("decision") == "accepted":
        original = state.get("original") or {}
        planned = prescription_pace_range(original) if original else None
        adjusted = work_pace_range(session)
        return WeatherPaceProposal(
            status="accepted",
            message=f"Allures du travail ajustées pour {state.get('temperature_c')} °C (+{state.get('percent')} %).",
            temperature_c=state.get("temperature_c"),
            percent=state.get("percent"),
            planned=(pace_text(planned[0]), pace_text(planned[1])) if planned else None,
            adjusted=(pace_text(adjusted[0]), pace_text(adjusted[1])) if adjusted else None,
            on_watch=on_watch(row),
        )

    paces = work_pace_range(session)
    weather = (weather_loader or (lambda day: _weather(db, athlete_profile_id, day, today)))(row.date)
    if paces is None or weather is None:
        return None
    message = weather_pace_message(
        fastest=paces[0], slowest=paces[1],
        min_temperature_c=weather.min_temperature_c, max_temperature_c=weather.max_temperature_c,
        max_wind_kmh=weather.max_wind_kmh,
    )
    if message is None:
        return None
    heat = adjust_for_heat(paces[0], paces[1], weather.max_temperature_c)
    status = "info" if heat is None else ("declined" if state.get("decision") == "declined" else "proposed")
    return WeatherPaceProposal(
        status=status,
        message=message,
        temperature_c=round(weather.max_temperature_c),
        percent=heat.percent if heat else None,
        planned=(pace_text(paces[0]), pace_text(paces[1])),
        adjusted=(pace_text(heat.fastest_seconds_per_km), pace_text(heat.slowest_seconds_per_km)) if heat else None,
        on_watch=on_watch(row),
    )


def decide_weather_pace(
    db: Session,
    athlete_profile_id: UUID,
    session_id: UUID,
    decision: str,
    *,
    today: date,
    weather_loader: Callable[[date], WeatherSummary | None] | None = None,
) -> bool:
    """Applique le choix de l'athlète (accept, decline). Rend True si les allures ont changé."""

    row = _row(db, athlete_profile_id, session_id)
    prescription = dict(row.prescription or {})
    accepted = (prescription.get("weather_pace") or {}).get("decision") == "accepted"
    if decision == "decline":
        row.prescription = without_weather_paces(prescription)
        db.commit()
        return accepted
    proposal = weather_pace_proposal(db, athlete_profile_id, session_id, today=today, weather_loader=weather_loader)
    if proposal is None or proposal.percent is None or proposal.status == "accepted":
        raise ValueError("Pas d'ajustement à proposer pour cette séance.")
    row.prescription = with_weather_paces(
        prescription, percent=proposal.percent, temperature_c=proposal.temperature_c or 0
    )
    db.commit()
    return True
