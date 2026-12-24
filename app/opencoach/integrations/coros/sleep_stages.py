"""Phases du sommeil COROS (outil ``querySleepStages``), nuit et siestes.

Format texte : un bloc par jour de réveil (« Sleep stages, wake-up day AAAA-MM-JJ »), puis
« Main sleep <début> – <fin> (+01:00, 8h34m) » ou « Nap … », suivi d'une ligne par phase
« 22:43:00–22:46:00 awake 3m ». Les phases COROS : awake, light, deep, rem, off, active, unclear.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date, datetime

STAGES_TOOL = "querySleepStages"
STAGES = ("awake", "rem", "light", "deep")

_DAY = re.compile(r"wake-up day (\d{4}-\d{2}-\d{2})")
_EPISODE = re.compile(r"^\s*(Main sleep|Nap)\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2}):\d{2}\s*[–-]\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}):\d{2}")
_STAGE = re.compile(r"^\s*(\d{2}:\d{2}):\d{2}\s*[–-]\s*(\d{2}:\d{2}):\d{2}\s+([a-z]+)\s+(?:(\d+)h)?(\d+)m")


@dataclass
class SleepEpisode:
    main: bool
    start: datetime
    end: datetime
    stages: list[tuple[str, int]] = field(default_factory=list)  # (phase, minutes), dans l'ordre


@dataclass
class SleepNight:
    day: date
    episodes: list[SleepEpisode] = field(default_factory=list)


def _text(response: object) -> str:
    if isinstance(response, dict):
        text = "\n".join(item.get("text", "") for item in response.get("content", []) if isinstance(item, dict))
    else:
        text = str(response)
    return text.strip().strip('"').replace("\\n", "\n")


def parse_sleep_stages(response: object) -> list[SleepNight]:
    nights: list[SleepNight] = []
    for line in _text(response).splitlines():
        if (match := _DAY.search(line)):
            nights.append(SleepNight(day=date.fromisoformat(match.group(1))))
        elif (match := _EPISODE.match(line)) and nights:
            nights[-1].episodes.append(SleepEpisode(
                main=match.group(1) == "Main sleep",
                start=datetime.fromisoformat(match.group(2)),
                end=datetime.fromisoformat(match.group(3)),
            ))
        elif (match := _STAGE.match(line)) and nights and nights[-1].episodes:
            stage = match.group(3)
            minutes = int(match.group(4) or 0) * 60 + int(match.group(5))
            nights[-1].episodes[-1].stages.append((stage if stage in STAGES else "awake" if stage in ("off", "active") else "light", minutes))
    return nights
