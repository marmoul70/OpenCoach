"""Durées et nombres écrits comme on les dit, dans les textes du débrief."""

from __future__ import annotations

import re


def readable_seconds(seconds: float) -> str:
    """« 45 s », « 5 min », « 1 min 33 »."""

    minutes, rest = divmod(round(seconds), 60)
    if minutes == 0:
        return f"{rest} s"
    if minutes >= 60:
        return readable_minutes(minutes)
    return f"{minutes} min {rest:02d}" if rest else f"{minutes} min"


def readable_minutes(minutes: float) -> str:
    """« 58 min », « 2 h », « 2 h 07 »."""

    hours, rest = divmod(round(minutes), 60)
    if hours == 0:
        return f"{rest} min"
    return f"{hours} h {rest:02d}" if rest else f"{hours} h"


def readable_decimal(value: float, digits: int = 1) -> str:
    """« 2,3 », « 5 » : virgule, sans zéro inutile."""

    text = f"{value:.{digits}f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text.replace(".", ",")


_SECONDS = re.compile(r"\b(\d+(?:\.\d+)?) s\b(?!/)")
_MINUTES = re.compile(r"(?<![\d.,])(\d{2,}(?:\.\d+)?) min\b(?! \d)")
_DECIMAL = re.compile(r"\b(\d+\.\d+)(?= (?:%|km/h|km\b))")
_LOAD = re.compile(r"(Charge [^:.]*: )(\d+(?:\.\d+)?) sur (\d+(?:\.\d+)?)")
_SAME_RECOVERY = re.compile(r"récupérations de ([^,.]+?) pour \1 prévues")
_SAME_WORK = re.compile(
    r"L'intensité est correctement respectée : ([^,.]+?) de moyenne pour une cible de \1\."
)


def rewrite_stored_text(text: str) -> str:
    """Débriefs enregistrés avant la 1.11.1 (« 300.0 s ») : seule l'écriture change."""

    text = _LOAD.sub(
        lambda match: f"{match[1]}{round(float(match[2]))} sur {round(float(match[3]))}", text
    )
    text = _MINUTES.sub(lambda match: readable_minutes(float(match[1])), text)
    text = _SECONDS.sub(lambda match: readable_seconds(float(match[1])), text)
    text = _DECIMAL.sub(lambda match: readable_decimal(float(match[1])), text)
    text = _SAME_RECOVERY.sub(r"récupérations de \1, comme prévu", text)
    return _SAME_WORK.sub(r"Tes répétitions ont duré \1 en moyenne, comme prévu.", text)
