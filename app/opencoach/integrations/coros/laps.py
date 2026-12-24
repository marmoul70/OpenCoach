"""Tours enregistrés par la montre COROS (outil ``queryActivityLapData``).

COROS garde les tours bien après le fichier FIT (plus donné au-delà de trois mois
environ) : ils remplissent la tuile « Tours » d'une vieille sortie. Réponse JSON :
``lapGroups`` (type 2 = tours, type -1 = total), distance en centimètres, temps en
secondes.
"""

from __future__ import annotations

import json
from typing import Any

LAPS_TOOL = "queryActivityLapData"


def _payload(response: object) -> dict[str, Any]:
    if isinstance(response, dict) and "lapGroups" in response:
        return response
    if isinstance(response, dict):
        text = "\n".join(item.get("text", "") for item in response.get("content", []) if isinstance(item, dict))
    else:
        text = str(response)
    try:
        data = json.loads(text)
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def _number(value: object) -> float | None:
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def parse_laps(response: object) -> list[dict[str, Any]]:
    """Tours au format de la fiche d'une sortie (``ActivityLap``)."""

    groups = [
        group for group in _payload(response).get("lapGroups", [])
        if isinstance(group, dict) and group.get("type") != -1 and isinstance(group.get("laps"), list)
    ]
    if not groups:
        return []
    laps = max(groups, key=lambda group: len(group["laps"]))["laps"]
    result = []
    for position, lap in enumerate(laps, start=1):
        if not isinstance(lap, dict):
            continue
        centimeters = _number(lap.get("distance"))
        seconds = _number(lap.get("time"))
        distance = round(centimeters / 100, 1) if centimeters is not None else None
        result.append({
            "label": f"Tour {position}",
            "type": "LAP",
            "distance_m": distance,
            "moving_time_seconds": round(seconds) if seconds is not None else None,
            "elapsed_time_seconds": round(seconds) if seconds is not None else None,
            "average_speed_mps": round(distance / seconds, 3) if distance and seconds else None,
            "average_heart_rate": _number(lap.get("avgHr")) or None,
            "max_heart_rate": _number(lap.get("maxHr")) or None,
            "average_cadence": _number(lap.get("avgCadence")) or None,
            "elevation_gain_m": _number(lap.get("elevGain")),
        })
    return result
