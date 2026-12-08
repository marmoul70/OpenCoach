"""Lecture des fichiers FIT COROS vers le détail d'activité OpenCoach.

COROS ne fournit par MCP qu'un résumé texte de chaque sortie. Le
fichier FIT d'origine contient en revanche tous les points (une
mesure par seconde) et les tours : il donne aux activités COROS le
même détail que celles d'Intervals.icu (flux FC, allure, cadence,
puissance, distance, et tours).
"""

from __future__ import annotations

import io
import warnings
from datetime import datetime
from typing import Any

import fitdecode

from opencoach.models import (
    ActivityDetail,
    ActivityInterval,
    ActivityStream,
    ActivityStreams,
)


class CorosFitError(ValueError):
    """Fichier FIT illisible."""


# La cadence FIT d'une course est exprimée par jambe (tours/min) :
# OpenCoach l'affiche en pas par minute, comme le résumé COROS.
_STEP_CADENCE_SPORTS = {"running", "walking", "hiking"}


def parse_coros_fit(
    content: bytes,
    provider_activity_id: str,
) -> ActivityDetail:
    """Convertit un fichier FIT en ``ActivityDetail``."""

    return read_coros_fit(content, provider_activity_id)[0]


def read_coros_fit(
    content: bytes,
    provider_activity_id: str,
) -> tuple[ActivityDetail, str | None]:
    """Détail de la sortie et nom de la montre (« COROS PACE 4 Pro »)."""

    records: list[dict[str, Any]] = []
    laps: list[dict[str, Any]] = []
    sport: str | None = None
    device: str | None = None

    try:
        with warnings.catch_warnings():
            # Les montres COROS déclarent quelques champs de taille
            # non standard : fitdecode les ignore en avertissant.
            warnings.simplefilter("ignore")
            with fitdecode.FitReader(
                io.BytesIO(content),
                check_crc=fitdecode.CrcCheck.DISABLED,
            ) as reader:
                for frame in reader:
                    if not isinstance(frame, fitdecode.FitDataMessage):
                        continue
                    if frame.name == "record":
                        records.append(_fields(frame))
                    elif frame.name == "lap":
                        laps.append(_fields(frame))
                    elif frame.name == "session" and sport is None:
                        sport = _text(_fields(frame).get("sport"))
                    elif frame.name == "device_info" and device is None:
                        product = _fields(frame).get("product_name")
                        if isinstance(product, str) and product.strip():
                            device = product.strip()
    except fitdecode.FitError as exc:
        raise CorosFitError("Fichier FIT COROS illisible.") from exc

    records = [
        record
        for record in records
        if isinstance(record.get("timestamp"), datetime)
    ]
    records.sort(key=lambda record: record["timestamp"])
    step_cadence = (sport or "running") in _STEP_CADENCE_SPORTS

    streams = _build_streams(records, step_cadence=step_cadence)
    intervals = _build_laps(records, laps, step_cadence=step_cadence)

    detail = ActivityDetail(
        provider_activity_id=provider_activity_id,
        intervals=intervals,
        streams=streams,
        interval_summary=(),
        provider_lap_count=len(laps),
    )
    return detail, device


def _fields(frame: Any) -> dict[str, Any]:
    values: dict[str, Any] = {}
    for field in frame.fields:
        # Le premier champ d'un nom l'emporte (les champs « enhanced »
        # sont lus explicitement plus bas).
        values.setdefault(field.name, field.value)
    return values


def _text(value: object) -> str | None:
    return value.lower() if isinstance(value, str) else None


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _speed(values: dict[str, Any], *, average: bool = False) -> float | None:
    keys = (
        ("enhanced_avg_speed", "avg_speed")
        if average
        else ("enhanced_speed", "speed")
    )
    for key in keys:
        value = _number(values.get(key))
        if value is not None:
            return round(value, 3)
    return None


def _cadence(
    values: dict[str, Any],
    key: str,
    fraction_key: str,
    *,
    step_cadence: bool,
) -> float | None:
    cadence = _number(values.get(key))
    if cadence is None:
        return None
    cadence += _number(values.get(fraction_key)) or 0.0
    return round(cadence * 2 if step_cadence else cadence, 1)


def _build_streams(
    records: list[dict[str, Any]],
    *,
    step_cadence: bool,
) -> ActivityStreams:
    if not records:
        return ActivityStreams()

    start = records[0]["timestamp"]

    def stream(name: str, values: list[float | int | None]) -> ActivityStream | None:
        if all(value is None for value in values):
            return None
        return ActivityStream(stream_type=name, data=tuple(values))

    def rounded(value: float | None, digits: int = 1) -> float | None:
        return round(value, digits) if value is not None else None

    def whole(value: float | None) -> int | None:
        return int(round(value)) if value is not None else None

    return ActivityStreams(
        time=stream(
            "time",
            [
                int((record["timestamp"] - start).total_seconds())
                for record in records
            ],
        ),
        distance=stream(
            "distance",
            [rounded(_number(record.get("distance"))) for record in records],
        ),
        heartrate=stream(
            "heartrate",
            [whole(_number(record.get("heart_rate"))) for record in records],
        ),
        velocity_smooth=stream(
            "velocity_smooth",
            [_speed(record) for record in records],
        ),
        cadence=stream(
            "cadence",
            [
                _cadence(
                    record,
                    "cadence",
                    "fractional_cadence",
                    step_cadence=step_cadence,
                )
                for record in records
            ],
        ),
        watts=stream(
            "watts",
            [whole(_number(record.get("power"))) for record in records],
        ),
        altitude=stream(
            "altitude",
            [rounded(_altitude(record)) for record in records],
        ),
        latitude=stream(
            "latitude",
            [_degrees(record.get("position_lat")) for record in records],
        ),
        longitude=stream(
            "longitude",
            [_degrees(record.get("position_long")) for record in records],
        ),
        grade_adjusted_speed=stream(
            "grade_adjusted_speed",
            [rounded(_number(record.get("Effort Pace")), 3) for record in records],
        ),
    )


# Les positions FIT sont en « semicircles » (2^31 = 180°).
_SEMICIRCLE_TO_DEGREES = 180 / 2**31


def _degrees(value: object) -> float | None:
    number = _number(value)
    if number is None:
        return None
    degrees = number * _SEMICIRCLE_TO_DEGREES
    if not -180 <= degrees <= 180:
        return None
    return round(degrees, 6)


def _altitude(values: dict[str, Any]) -> float | None:
    for key in ("enhanced_altitude", "altitude"):
        value = _number(values.get(key))
        if value is not None:
            return value
    return None


def _build_laps(
    records: list[dict[str, Any]],
    laps: list[dict[str, Any]],
    *,
    step_cadence: bool,
) -> tuple[ActivityInterval, ...]:
    if not records:
        return ()

    start = records[0]["timestamp"]
    timestamps = [record["timestamp"] for record in records]
    result: list[ActivityInterval] = []

    ordered = sorted(
        (
            lap
            for lap in laps
            if isinstance(lap.get("start_time"), datetime)
        ),
        key=lambda lap: lap["start_time"],
    )

    for position, lap in enumerate(ordered, start=1):
        lap_start = lap["start_time"]
        lap_end = lap.get("timestamp")
        if not isinstance(lap_end, datetime) or lap_end < lap_start:
            continue

        # Indices dans les flux : début inclus, fin exclue (comme
        # Intervals.icu, où la fin d'un tour est le début du suivant).
        start_index = _first_index_at_or_after(timestamps, lap_start)
        end_index = (
            len(timestamps)
            if position == len(ordered)
            else _first_index_at_or_after(timestamps, lap_end)
        )
        if end_index <= start_index:
            continue

        timer = _number(lap.get("total_timer_time"))
        elapsed = _number(lap.get("total_elapsed_time"))
        result.append(
            ActivityInterval(
                provider_interval_id=str(lap.get("message_index", position - 1)),
                interval_type="LAP",
                label=f"Tour {position}",
                start_index=start_index,
                end_index=end_index,
                start_time_seconds=int((lap_start - start).total_seconds()),
                end_time_seconds=int((lap_end - start).total_seconds()),
                distance_m=_rounded_or_none(_number(lap.get("total_distance"))),
                moving_time_seconds=int(round(timer)) if timer is not None else None,
                elapsed_time_seconds=int(round(elapsed)) if elapsed is not None else None,
                average_speed_mps=_speed(lap, average=True),
                average_heart_rate=_number(lap.get("avg_heart_rate")),
                max_heart_rate=_number(lap.get("max_heart_rate")),
                average_cadence=_cadence(
                    lap,
                    "avg_running_cadence"
                    if lap.get("avg_running_cadence") is not None
                    else "avg_cadence",
                    "avg_fractional_cadence",
                    step_cadence=step_cadence,
                ),
                elevation_gain_m=_number(lap.get("total_ascent")),
            )
        )

    return tuple(result)


def _rounded_or_none(value: float | None) -> float | None:
    return round(value, 1) if value is not None else None


def _first_index_at_or_after(timestamps: list[datetime], moment: datetime) -> int:
    for index, value in enumerate(timestamps):
        if value >= moment:
            return index
    return len(timestamps)
