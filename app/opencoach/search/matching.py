"""Recherche globale : un texte tapé comparé à un élément (règles pures).

Sans accents ni majuscules, chaque mot tapé doit se retrouver. Une date s'écrit comme
on veut : « 23/12 », « 23/12/2025 », « 2025-12-23 », « 23 décembre », « décembre 2025 »,
« mardi », « hier », « aujourd'hui », « demain ». Un nombre seul ne compte que comme
mot entier (« 23 » ne trouve pas « 2023 »). Même règles que la recherche des sorties.
"""

from __future__ import annotations

import re
import unicodedata
from datetime import date, timedelta

MONTHS = (
    "janvier", "fevrier", "mars", "avril", "mai", "juin",
    "juillet", "aout", "septembre", "octobre", "novembre", "decembre",
)
WEEKDAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_NUMBER = re.compile(r"^\d+$")


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(char for char in text if unicodedata.category(char) != "Mn")
    return text.replace("’", "").replace("'", "")


def tokens(query: str) -> list[str]:
    return [token for token in normalize(query).split() if token]


def date_words(day: date, today: date) -> str:
    """Toutes les façons d'écrire une date, séparées par des espaces."""

    d, m, y = day.day, day.month, day.year
    words = [
        WEEKDAYS[day.weekday()], MONTHS[m - 1], str(d), "1er" if d == 1 else "", str(y),
        f"{d}/{m}", f"{d:02d}/{m:02d}", f"{d}/{m}/{y}", f"{d:02d}/{m:02d}/{y}",
        f"{m:02d}/{y}", f"{m}/{y}", f"{y}-{m:02d}-{d:02d}", f"{y}-{m:02d}",
        f"{d:02d}.{m:02d}.{y}", f"{d:02d}-{m:02d}-{y}",
        "aujourdhui" if day == today else "",
        "hier" if day == today - timedelta(days=1) else "",
        "demain" if day == today + timedelta(days=1) else "",
    ]
    return " ".join(word for word in words if word)


def score(query_tokens: list[str], text: str, day: date | None, today: date) -> int:
    """0 si l'élément ne correspond pas ; sinon plus c'est grand, mieux c'est."""

    if not query_tokens:
        return 0
    body = normalize(text)
    dates = date_words(day, today) if day else ""
    words = set(f"{body} {dates}".split())
    date_list = dates.split()
    total = 0
    for token in query_tokens:
        if _NUMBER.match(token):
            if token not in words:
                return 0
            total += 2
        elif token in body:
            # Début de mot ou mot entier : plus pertinent qu'un bout de mot.
            total += 3 if any(word.startswith(token) for word in body.split()) else 1
        elif any(word.startswith(token) for word in date_list):
            total += 2
        else:
            return 0
    if normalize(text).startswith(" ".join(query_tokens)):
        total += 2
    return total
