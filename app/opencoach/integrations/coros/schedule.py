"""Lecture du calendrier COROS (`queryTrainingSchedule`), en lecture seule.

COROS rend un rapport texte : une date (AAAA-MM-JJ), le nom de la séance,
puis `idInPlan`, `Distance` et `Estimated Time`. Plusieurs séances peuvent
suivre la même date.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import date
from typing import Any

_META_PREFIXES = (
    "=", "-", "Training Schedule", "Plan ID:", "Standalone workout", "Distance:",
    "Estimated Time:", "Load:", "To view", "To reschedule", "Use Plan ID", "idInPlan",
)


@dataclass(frozen=True)
class ScheduledWorkout:
    """Séance présente dans le calendrier de la montre."""

    day: date
    id_in_plan: str
    name: str
    estimated_seconds: int | None = None
    distance_km: float | None = None


def _texts(result: dict[str, Any]) -> list[str]:
    texts: list[str] = []
    for item in result.get("content", []) or []:
        raw = item if isinstance(item, str) else item.get("text") if isinstance(item, dict) else None
        if not isinstance(raw, str):
            continue
        # COROS emballe parfois son rapport dans une chaîne JSON (avec des \n échappés).
        try:
            decoded = json.loads(raw)
        except ValueError:
            decoded = None
        texts.append(decoded if isinstance(decoded, str) else raw)
    return texts


def _seconds(text: str) -> int | None:
    parts = [int(part) for part in text.split(":")]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return None


def parse_training_schedule(result: dict[str, Any]) -> list[ScheduledWorkout]:
    """Toutes les séances du rapport, dans l'ordre."""

    found: list[ScheduledWorkout] = []
    for text in _texts(result):
        day: date | None = None
        name: str | None = None
        current: dict[str, Any] | None = None

        def close() -> None:
            nonlocal current
            if current is not None:
                found.append(ScheduledWorkout(**current))
            current = None

        for raw_line in text.splitlines():
            line = raw_line.strip()
            if not line:
                continue
            day_match = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", line)
            if day_match:
                close()
                day = date(*(int(part) for part in day_match.groups()))
                name = None
                continue
            id_match = re.fullmatch(r"idInPlan\s*:\s*(\d+)", line, re.IGNORECASE)
            if id_match:
                close()
                if day is not None and name:
                    current = {"day": day, "id_in_plan": id_match.group(1), "name": name}
                name = None
                continue
            distance = re.match(r"Distance\s*:\s*([\d.]+)\s*km", line, re.IGNORECASE)
            if distance and current is not None:
                current["distance_km"] = float(distance.group(1))
                continue
            estimated = re.match(r"Estimated Time\s*:\s*([\d:]+)", line, re.IGNORECASE)
            if estimated and current is not None:
                current["estimated_seconds"] = _seconds(estimated.group(1))
                continue
            if day is not None and not line.startswith(_META_PREFIXES):
                # Un nouveau nom : la séance précédente de la même date est complète.
                close()
                name = line
        close()
    return found
