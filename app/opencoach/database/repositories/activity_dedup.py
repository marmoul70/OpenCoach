"""Une sortie enregistrée chez deux fournisseurs n'est comptée qu'une fois.

COROS et Intervals.icu peuvent remonter la même sortie (même départ à
quelques secondes près) : la copie du fournisseur prioritaire est
gardée (COROS, puis Intervals.icu, puis fichier importé). Rien n'est
supprimé en base ; seules les listes lues sont filtrées.
"""

from __future__ import annotations

from bisect import bisect_left, insort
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
    # Départs des sorties gardées, triés : seules celles à moins de
    # DUPLICATE_WINDOW sont comparées (dichotomie, pas tout l'historique).
    starts: list[datetime] = []
    providers: dict[datetime, set[str]] = {}
    for index in ranked:
        item = items[index]
        start = _start(item)
        position = bisect_left(starts, start - DUPLICATE_WINDOW)
        duplicate = False
        while position < len(starts) and starts[position] <= start + DUPLICATE_WINDOW:
            if providers[starts[position]] - {item.provider}:
                duplicate = True
                break
            position += 1
        if duplicate:
            continue
        kept.append(index)
        if start not in providers:
            insort(starts, start)
            providers[start] = set()
        providers[start].add(item.provider)
    keep = set(kept)
    return [item for index, item in enumerate(items) if index in keep]
