"""Recherche globale : un texte tapé comparé à un élément (règles pures).

Sans accents ni majuscules, chaque mot tapé doit se retrouver. Une date s'écrit comme
on veut : « 23/12 », « 23/12/2025 », « 2025-12-23 », « 23 décembre », « décembre 2025 »,
« mardi », « hier », « aujourd'hui », « demain ». Un nombre seul ne compte que comme
mot entier (« 23 » ne trouve pas « 2023 »). Même règles que la recherche des sorties.
"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from datetime import date, timedelta

MONTHS = (
    "janvier", "fevrier", "mars", "avril", "mai", "juin",
    "juillet", "aout", "septembre", "octobre", "novembre", "decembre",
)
WEEKDAYS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
_NUMBER = re.compile(r"^\d+$")


@lru_cache(maxsize=16384)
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


_SPLIT = re.compile(r"[^a-z0-9/.\-]+")
_WORD = re.compile(r"[a-z0-9]+")


def _words(text: str) -> list[str]:
    """Mots d'un texte normalisé : la ponctuation coupe (« (pass » → « pass »)."""

    return _WORD.findall(text)


@lru_cache(maxsize=65536)
def _close(token: str, word: str) -> bool:
    """Une faute de frappe au plus (lettre en trop, en moins, changée ou inversée)."""

    if abs(len(token) - len(word)) > 1:
        return False
    previous2: list[int] | None = None
    previous = list(range(len(word) + 1))
    for i, a in enumerate(token, 1):
        current = [i] + [0] * len(word)
        for j, b in enumerate(word, 1):
            cost = 0 if a == b else 1
            current[j] = min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
            if previous2 is not None and i > 1 and j > 1 and a == word[j - 2] and token[i - 2] == b:
                current[j] = min(current[j], previous2[j - 2] + 1)
        previous2, previous = previous, current
    return previous[-1] <= 1


def _fuzzy(token: str, words: list[str]) -> bool:
    if len(token) < 4:
        return False
    return any(_close(token, word) or (len(word) > len(token) and _close(token, word[: len(token)])) for word in words)


def score(query_tokens: list[str], text: str, day: date | None, today: date, *, title: str | None = None) -> int:
    """0 si l'élément ne correspond pas ; sinon plus c'est grand, mieux c'est.

    Un mot trouvé dans le titre compte double ; une faute de frappe est tolérée
    (mots de 4 lettres ou plus), avec moins de points.
    """

    if not query_tokens:
        return 0
    body = normalize(text)
    body_words = _words(body)
    head = normalize(title) if title else ""
    head_words = _words(head)
    dates = date_words(day, today) if day else ""
    date_list = dates.split()
    exact = set(body_words) | set(date_list) | set(_SPLIT.split(body))
    total = 0
    for token in query_tokens:
        in_title = any(word.startswith(token) for word in head_words)
        if _NUMBER.match(token):
            if token not in exact and token not in head_words:
                return 0
            total += 2 + (3 if token in head_words else 0)
        elif any(word.startswith(token) for word in body_words) or in_title:
            total += 3 + (3 if in_title else 0)
        elif len(token) >= 3 and token in body:
            total += 1
        elif any(word.startswith(token) for word in date_list):
            total += 2
        elif _fuzzy(token, head_words):
            total += 2
        elif _fuzzy(token, body_words):
            total += 1
        else:
            return 0
    phrase = " ".join(query_tokens)
    if head and " ".join(head_words).startswith(phrase):
        total += 6 if " ".join(head_words) == phrase else 4
    elif body.startswith(phrase):
        total += 2
    return total
