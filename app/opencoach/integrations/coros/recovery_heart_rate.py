"""FC de récupération d'une sortie, lue dans « queryActivityDetail » (COROS).

La montre relève la FC pendant les deux minutes qui suivent l'arrêt :
« Recovery heart rate: stopped …, 146 → 113 bpm; 1 min 127 bpm, 2 min 113 bpm ».
On garde la FC à l'arrêt, à 1 min et à 2 min ; la baisse se calcule à la lecture.
"""

from __future__ import annotations

import re
from typing import Any

from opencoach.coaching.athlete_feel import _text

RECOVERY_DETAIL_TOOL = "queryActivityDetail"
# Clé du relevé dans l'activité gardée (présente même vide : déjà demandé).
RECOVERY_KEY = "recovery_heart_rate"

_LINE = re.compile(
    r"Recovery heart rate:[^\n]*?(\d{2,3})\s*(?:→|->)\s*(\d{2,3})\s*bpm"
    r"(?:;\s*1 min\s*(\d{2,3})\s*bpm)?(?:,\s*2 min\s*(\d{2,3})\s*bpm)?",
    re.IGNORECASE,
)


def _bpm(value: str | None) -> int | None:
    if value is None:
        return None
    number = int(value)
    return number if 40 <= number <= 230 else None


def parse_recovery_heart_rate(activity_detail: object) -> dict[str, Any]:
    """Relevé de FC de récupération ; dictionnaire vide si la montre n'en a pas."""

    match = _LINE.search(_text(activity_detail))
    if match is None:
        return {}
    start = _bpm(match.group(1))
    one_min = _bpm(match.group(3))
    two_min = _bpm(match.group(4)) or _bpm(match.group(2))
    if start is None or two_min is None:
        return {}
    return {"start_bpm": start, "one_min_bpm": one_min, "two_min_bpm": two_min}
