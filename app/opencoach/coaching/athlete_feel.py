"""Ressenti noté par l'athlète après la sortie.

Deux sources :

- COROS : l'effort perçu saisi sur la montre en fin de séance
  (« Perceived Effort: Easy » dans le résumé de la sortie) ;
- Intervals.icu : la note ``feel`` (1 = en pleine forme … 5 = très faible).

Les deux sont ramenés à une échelle commune de 1 (très facile, en forme)
à 5 (épuisé), pour que le coach puisse les lire de la même façon.
"""

from __future__ import annotations

import re
from typing import Any

# Libellés COROS connus, du plus précis au plus général.
_COROS_LEVELS: tuple[tuple[str, int, str], ...] = (
    ("very easy", 1, "Très facile"),
    ("extremely easy", 1, "Très facile"),
    ("exhausted", 5, "Épuisé"),
    ("very tired", 5, "Très fatigué"),
    ("very hard", 5, "Très dur"),
    ("extremely hard", 5, "Très dur"),
    ("max", 5, "Effort maximal"),
    ("somewhat tired", 4, "Plutôt fatigué"),
    ("tired", 4, "Fatigué"),
    ("hard", 4, "Dur"),
    ("moderate", 3, "Modéré"),
    ("normal", 3, "Normal"),
    ("easy", 2, "Facile"),
)

_INTERVALS_LEVELS = {
    1: "En pleine forme",
    2: "Bonnes sensations",
    3: "Normal",
    4: "Sensations moyennes",
    5: "Très faible",
}

_PERCEIVED_EFFORT = re.compile(r"Perceived Effort\s*:\s*([^\n\"\\]+)", re.IGNORECASE)


def _text(value: object) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        if isinstance(value.get("text"), str):
            return value["text"]
        return "\n".join(_text(item) for item in value.values())
    if isinstance(value, list):
        return "\n".join(_text(item) for item in value)
    return ""


def coros_perceived_effort(activity_detail: object) -> dict[str, Any] | None:
    match = _PERCEIVED_EFFORT.search(_text(activity_detail))
    if match is None:
        return None
    raw = match.group(1).strip()
    lowered = raw.lower()
    for keyword, level, label in _COROS_LEVELS:
        if keyword in lowered:
            return {"source": "coros", "level": level, "label": label, "raw": raw}
    return {"source": "coros", "level": None, "label": raw, "raw": raw}


def athlete_feel(
    *,
    coros_activity_detail: object = None,
    intervals_feel: int | None = None,
) -> dict[str, Any] | None:
    """Ressenti de l'athlète, ou ``None`` s'il n'a rien noté."""

    feel = coros_perceived_effort(coros_activity_detail)
    if feel is not None:
        return feel
    if isinstance(intervals_feel, int) and intervals_feel in _INTERVALS_LEVELS:
        return {
            "source": "intervals",
            "level": intervals_feel,
            "label": _INTERVALS_LEVELS[intervals_feel],
            "raw": str(intervals_feel),
        }
    return None
