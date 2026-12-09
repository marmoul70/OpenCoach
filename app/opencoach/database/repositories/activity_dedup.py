"""Une sortie enregistrée chez deux fournisseurs n'est comptée qu'une fois.

COROS et Intervals.icu peuvent remonter la même sortie (même départ à
quelques secondes près) : la copie du fournisseur prioritaire est
gardée (COROS, puis Intervals.icu, puis fichier importé). Rien n'est
supprimé en base ; seules les listes lues sont filtrées.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TypeVar

PROVIDER_PRIORITY = {"coros": 0, "intervals": 1, "fit": 2}
DUPLICATE_WINDOW = timedelta(minutes=10)

T = TypeVar("T")


def _start(item) -> datetime:
    value = item.start_at
    return value.replace(tzinfo=None) if value.tzinfo else value


def deduplicate_activities(activities: list[T] | tuple[T, ...]) -> list[T]:
    """Sorties sans doublon inter-fournisseurs, dans l'ordre d'origine."""

    items = list(activities)
    if len(items) < 2:
        return items
    ranked = sorted(
        range(len(items)),
        key=lambda index: (PROVIDER_PRIORITY.get(items[index].provider, 9), _start(items[index])),
    )
    kept: list[int] = []
    by_start = []  # (départ, fournisseur) des sorties gardées
    for index in ranked:
        item = items[index]
        start = _start(item)
        if any(
            provider != item.provider and abs(other - start) <= DUPLICATE_WINDOW
            for other, provider in by_start
        ):
            continue
        kept.append(index)
        by_start.append((start, item.provider))
    keep = set(kept)
    return [item for index, item in enumerate(items) if index in keep]
