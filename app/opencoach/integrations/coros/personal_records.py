"""Records personnels gardés par COROS (outil ``queryPersonalRecords``).

Lignes du type « 5 km: 24:31 (2026-10-16, activity 4810…) », « Longest run: 61.53 km (…) »,
« Biggest climb: 2965 m (…) ». Les distances en miles sont écartées (doublons des distances
métriques pour un coureur français).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date

RECORDS_TOOL = "queryPersonalRecords"

LABELS = {
    "1 km": "1 km", "3 km": "3 km", "5 km": "5 km", "10 km": "10 km", "15 km": "15 km",
    "half marathon": "Semi", "half-marathon": "Semi", "21.1 km": "Semi", "marathon": "Marathon",
    "longest run": "Plus longue sortie", "biggest climb": "Plus gros dénivelé",
}

_LINE = re.compile(r"^\s*([^:]+):\s*(.+?)\s*\((\d{4})-(\d{2})-(\d{2})(?:,\s*activity\s+(\d+))?\)\s*$", re.IGNORECASE)


@dataclass(frozen=True, slots=True)
class CorosRecord:
    label: str
    value: str
    day: date
    activity_id: str | None


def _text(response: object) -> str:
    if isinstance(response, dict):
        text = "\n".join(item.get("text", "") for item in response.get("content", []) if isinstance(item, dict))
    else:
        text = str(response)
    return text.strip().strip('"').replace("\\n", "\n")


def _value(label: str, raw: str) -> str:
    if label == "Plus longue sortie":
        match = re.match(r"([\d.]+)\s*km", raw)
        return f"{float(match.group(1)):.1f} km".replace(".", ",") if match else raw
    if label == "Plus gros dénivelé":
        match = re.match(r"(\d+)\s*m", raw)
        return f"{int(match.group(1)):,} m".replace(",", "\u202f") if match else raw
    return raw


def parse_records(response: object) -> list[CorosRecord]:
    records = []
    for line in _text(response).splitlines():
        match = _LINE.match(line)
        if not match:
            continue
        label = LABELS.get(match.group(1).strip().lower())
        if not label:
            continue
        records.append(CorosRecord(
            label=label,
            value=_value(label, match.group(2).strip()),
            day=date(int(match.group(3)), int(match.group(4)), int(match.group(5))),
            activity_id=match.group(6),
        ))
    order = list(dict.fromkeys(LABELS.values()))
    return sorted(records, key=lambda record: order.index(record.label))
