"""Lecture des bilans COROS : récupération et forme (VO2max, seuil, prédictions).

COROS MCP renvoie ces bilans en texte, par exemple :

    Recovery: 77%
    Level: Normal
    Estimated Full Recovery: 24h

    VO2max: 49
    Running Level: 80
    Threshold Pace: 4:45 /km
    10 km Prediction: 47:20
"""

from __future__ import annotations

import re
from typing import Any

PREDICTION_DISTANCES = (
    ("5k", r"5\s*km"),
    ("10k", r"10\s*km"),
    ("half_marathon", r"half\s*marathon"),
    ("marathon", r"marathon"),
)


def collect_text(value: object) -> str:
    """Texte d'une réponse MCP (``content[].text``, éventuellement entre guillemets)."""

    if isinstance(value, str):
        text = value
        if len(text) >= 2 and text[0] == text[-1] == '"':
            text = text[1:-1]
        return text.replace("\\n", "\n")
    if isinstance(value, dict):
        return "\n".join(collect_text(item) for item in value.values())
    if isinstance(value, list):
        return "\n".join(collect_text(item) for item in value)
    return ""


def _line(text: str, label: str) -> str | None:
    match = re.search(rf"^\s*{label}\s*:\s*(.+?)\s*$", text, re.IGNORECASE | re.MULTILINE)
    return match.group(1) if match else None


def _integer(value: str | None) -> int | None:
    if value is None:
        return None
    match = re.search(r"\d+", value)
    return int(match.group()) if match else None


def _clock_seconds(value: str | None) -> int | None:
    """« 4:45 » → 285 ; « 1:46:15 » → 6375."""

    if value is None:
        return None
    match = re.search(r"\d+(?::\d{1,2}){1,2}", value)
    if not match:
        return None
    seconds = 0
    for part in match.group().split(":"):
        seconds = seconds * 60 + int(part)
    return seconds


def _hours(value: str | None) -> float | None:
    if value is None:
        return None
    match = re.search(r"(\d+(?:[.,]\d+)?)\s*h", value, re.IGNORECASE)
    if match:
        return float(match.group(1).replace(",", "."))
    minutes = re.search(r"(\d+)\s*min", value, re.IGNORECASE)
    return round(int(minutes.group(1)) / 60, 2) if minutes else None


def parse_recovery_status(text: str) -> dict[str, Any] | None:
    percent = _integer(_line(text, "Recovery"))
    if percent is None:
        return None
    return {
        "recovery_percent": min(100, percent),
        "level": _line(text, "Level"),
        "full_recovery_hours": _hours(_line(text, r"Estimated Full Recovery")),
    }


def parse_fitness_assessment(text: str) -> dict[str, Any] | None:
    predictions: dict[str, int] = {}
    for key, label in PREDICTION_DISTANCES:
        seconds = _clock_seconds(_line(text, rf"{label}\s*Prediction"))
        if seconds:
            predictions[key] = seconds
    result = {
        "vo2max": _integer(_line(text, "VO2\\s*max")),
        "running_level": _integer(_line(text, "Running Level")),
        "threshold_pace_seconds_per_km": _clock_seconds(_line(text, "Threshold Pace")),
        "predictions": predictions,
    }
    if result["vo2max"] is None and result["threshold_pace_seconds_per_km"] is None and not predictions:
        return None
    return result
