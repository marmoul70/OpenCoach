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


# [ \t] et non \s : une journée vide ne doit pas prendre la ligne suivante.
_HISTORY_LINE = re.compile(r"^[ \t]*(\d{4}-\d{2}-\d{2})[ \t]*:[ \t]*(.*)$", re.MULTILINE)


def parse_evolab_history(text: str) -> list[dict[str, Any]]:
    """Historique EvoLab, une ligne par jour (plus récent d'abord chez COROS) :

        2026-12-15: VO2max 49, running level 80.3, threshold pace 4:45 /km,
                    threshold HR 163 bpm, load 6-week 61, load 7-day 77, ratio 1.26
        2026-12-14: load 6-week 60, load 7-day 69, ratio 1.15

    Retourne, du plus ancien au plus récent, ``{"date", "vo2max",
    "running_level", "threshold_pace_seconds_per_km", "threshold_hr",
    "load_long", "load_short"}`` ; les jours vides sont ignorés.
    """

    def number(pattern: str, body: str) -> float | None:
        match = re.search(pattern, body, re.IGNORECASE)
        return float(match.group(1)) if match else None

    days: list[dict[str, Any]] = []
    for day, body in _HISTORY_LINE.findall(text):
        pace = re.search(r"threshold pace\s*(\d+:\d{2})", body, re.IGNORECASE)
        vo2max = number(r"VO2\s*max\s*(\d+(?:\.\d+)?)", body)
        entry = {
            "date": day,
            "vo2max": int(vo2max) if vo2max is not None else None,
            "running_level": number(r"running level\s*(\d+(?:\.\d+)?)", body),
            "threshold_pace_seconds_per_km": _clock_seconds(pace.group(1)) if pace else None,
            "threshold_hr": number(r"threshold HR\s*(\d+)", body),
            "load_long": number(r"load 6-week\s*(\d+(?:\.\d+)?)", body),
            "load_short": number(r"load 7-day\s*(\d+(?:\.\d+)?)", body),
        }
        if any(value is not None for key, value in entry.items() if key != "date"):
            days.append(entry)
    return sorted(days, key=lambda entry: entry["date"])
