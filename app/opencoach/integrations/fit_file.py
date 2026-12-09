"""Lecture d'un fichier FIT quelconque (export Strava, Garmin, COROS…).

Le détail (flux, tours) réutilise le lecteur COROS ; ce module ajoute le
résumé de la sortie : départ, durée, distance, dénivelé, FC, sport. Les
valeurs du message « session » priment ; à défaut (fichiers convertis
depuis un GPX), elles sont recalculées à partir des points.
"""

from __future__ import annotations

import io
import struct
import warnings
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import fitdecode

from opencoach.integrations.coros.fit_detail import CorosFitError, read_coros_fit
from opencoach.models.activity_detail import ActivityDetail


class FitFileError(ValueError):
    """Fichier FIT illisible ou sans sortie exploitable."""


# Sport FIT (et sous-sport) → libellé OpenCoach, comme pour COROS.
_SPORT_LABELS = {
    "running": "Course extérieure",
    "cycling": "Vélo",
    "walking": "Marche",
    "hiking": "Randonnée",
    "swimming": "Natation piscine",
    "training": "Renforcement musculaire",
}
_SUB_SPORT_LABELS = {
    "trail": "Trail",
    "treadmill": "Course sur tapis",
    "track": "Piste",
    "mountain": "VTT",
    "gravel_cycling": "Gravel",
    "indoor_cycling": "Vélo d'intérieur",
    "open_water": "Eau libre",
    "strength_training": "Renforcement musculaire",
}


@dataclass(frozen=True, slots=True)
class FitActivity:
    start_at: datetime  # UTC, sans fuseau (comme les autres sorties)
    sport_type: str
    elapsed_time_seconds: int | None
    moving_time_seconds: int | None
    distance_m: float | None
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    average_speed_mps: float | None
    max_speed_mps: float | None
    average_heart_rate: float | None
    max_heart_rate: float | None
    average_cadence: float | None
    average_power_w: float | None
    calories: int | None
    average_temperature_c: float | None
    device_name: str | None
    detail: ActivityDetail


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _fields(frame: Any) -> dict[str, Any]:
    return {field.name: field.value for field in frame.fields}


def _first(values: dict[str, Any], *names: str) -> float | None:
    for name in names:
        number = _number(values.get(name))
        if number is not None:
            return number
    return None


def _utc_naive(moment: datetime) -> datetime:
    if moment.tzinfo is not None:
        moment = moment.astimezone(timezone.utc).replace(tzinfo=None)
    return moment


def _stream(detail: ActivityDetail, name: str) -> list[float]:
    stream = getattr(detail.streams, name, None)
    if stream is None:
        return []
    return [float(value) for value in stream.data if isinstance(value, (int, float))]


def _climb(altitudes: list[float]) -> tuple[float | None, float | None]:
    """D+ et D- avec un seuil de 2 m pour gommer le bruit d'altitude."""

    if len(altitudes) < 2:
        return None, None
    gain = loss = 0.0
    reference = altitudes[0]
    for altitude in altitudes[1:]:
        delta = altitude - reference
        if abs(delta) >= 2:
            if delta > 0:
                gain += delta
            else:
                loss -= delta
            reference = altitude
    return round(gain), round(loss)


def read_fit_activity(content: bytes, provider_activity_id: str) -> FitActivity:
    session: dict[str, Any] = {}
    first_record: datetime | None = None
    manufacturer: str | None = None
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            with fitdecode.FitReader(io.BytesIO(content), check_crc=fitdecode.CrcCheck.DISABLED) as reader:
                for frame in reader:
                    if not isinstance(frame, fitdecode.FitDataMessage):
                        continue
                    if frame.name == "session" and not session:
                        session = _fields(frame)
                    elif frame.name == "record" and first_record is None:
                        stamp = _fields(frame).get("timestamp")
                        if isinstance(stamp, datetime):
                            first_record = stamp
                    elif frame.name == "file_id" and manufacturer is None:
                        value = _fields(frame).get("manufacturer")
                        manufacturer = value if isinstance(value, str) else None
        detail, device = read_coros_fit(content, provider_activity_id)
    except (fitdecode.FitError, CorosFitError, struct.error, ValueError) as exc:
        raise FitFileError("Ce fichier n'est pas un fichier FIT lisible.") from exc

    start = session.get("start_time")
    if not isinstance(start, datetime):
        start = first_record
    if start is None:
        raise FitFileError("Le fichier FIT ne contient aucune sortie datée.")

    times = _stream(detail, "time")
    distances = _stream(detail, "distance")
    heart_rates = [value for value in _stream(detail, "heartrate") if value > 0]
    speeds = _stream(detail, "velocity_smooth")

    elapsed = _first(session, "total_elapsed_time") or (times[-1] if times else None)
    moving = _first(session, "total_timer_time") or elapsed
    distance = _first(session, "total_distance") or (max(distances) if distances else None)
    gain, loss = _climb(_stream(detail, "altitude"))
    gain = _first(session, "total_ascent") if session.get("total_ascent") is not None else gain
    loss = _first(session, "total_descent") if session.get("total_descent") is not None else loss
    average_speed = _first(session, "enhanced_avg_speed", "avg_speed")
    if average_speed is None and distance and moving:
        average_speed = distance / moving

    sport = str(session.get("sport") or "running")
    sub_sport = str(session.get("sub_sport") or "")
    sport_type = _SUB_SPORT_LABELS.get(sub_sport) or _SPORT_LABELS.get(sport) or "Course extérieure"

    return FitActivity(
        start_at=_utc_naive(start),
        sport_type=sport_type,
        elapsed_time_seconds=round(elapsed) if elapsed else None,
        moving_time_seconds=round(moving) if moving else None,
        distance_m=round(distance, 1) if distance else None,
        elevation_gain_m=gain,
        elevation_loss_m=loss,
        average_speed_mps=round(average_speed, 3) if average_speed else None,
        max_speed_mps=_first(session, "enhanced_max_speed", "max_speed") or (max(speeds) if speeds else None),
        average_heart_rate=_first(session, "avg_heart_rate")
        or (round(sum(heart_rates) / len(heart_rates)) if heart_rates else None),
        max_heart_rate=_first(session, "max_heart_rate") or (max(heart_rates) if heart_rates else None),
        average_cadence=_average_cadence(session, detail, sport),
        average_power_w=_first(session, "avg_power"),
        calories=round(_first(session, "total_calories") or 0) or None,
        average_temperature_c=_first(session, "avg_temperature"),
        device_name=device or (manufacturer.capitalize() if manufacturer else None),
        detail=detail,
    )


def _average_cadence(session: dict[str, Any], detail: ActivityDetail, sport: str) -> float | None:
    cadence = _first(session, "avg_running_cadence", "avg_cadence")
    if cadence is not None:
        # Comme le détail : pas par minute pour la course et la marche.
        return cadence * 2 if sport in {"running", "walking", "hiking"} else cadence
    values = [value for value in _stream(detail, "cadence") if value > 0]
    return round(sum(values) / len(values)) if values else None

