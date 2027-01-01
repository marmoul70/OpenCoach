"""Préférences de l'athlète appliquées à la rotation des variantes.

Les séances « à éviter » sortent de la rotation (sauf s'il ne reste plus
rien), les favorites y reviennent deux fois plus souvent. Les
préférences sont posées pour la durée d'une génération de séance
(``using_preferences``) : les constructeurs de séances les lisent sans
qu'on ait à les faire descendre dans chaque fonction. Règles
déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator, Mapping, Sequence
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import TypeVar

T = TypeVar("T")


def normalize_name(name: str) -> str:
    return name.strip().rstrip(".").strip().casefold()


@dataclass(frozen=True, slots=True)
class StrengthContext:
    """Ce que le générateur de renfo doit savoir de l'athlète (génération réelle seulement)."""

    equipment: frozenset[str] = frozenset()
    # Exercices faits ces trois dernières semaines (moins proposés), et deux fois ou plus (version plus dure).
    recent: frozenset[str] = frozenset()
    mastered: frozenset[str] = frozenset()
    sore_joints: frozenset[str] = frozenset()
    # 1 à 3, d'après les séances de renfo faites sur 10 semaines.
    level: int = 1
    prefer_tags: frozenset[str] = frozenset()
    # Dernier ressenti : +1 trop facile, -1 trop dur ; exercices de cette séance à rendre plus faciles.
    effort: int = 0
    eased: frozenset[str] = frozenset()
    # Charges du matériel (haltères de 8 kg, élastique fort…) : le coach dit laquelle prendre.
    loads: tuple = ()


@dataclass(frozen=True, slots=True)
class VariantPreferences:
    favorites: frozenset[str] = field(default_factory=frozenset)
    avoided: frozenset[str] = field(default_factory=frozenset)
    # Séances faites ces dernières semaines, par type ; None : inconnu.
    recent_sessions: Mapping[str, int] | None = field(default=None, hash=False)
    # Séances rapides comptées comme déjà faites, d'après le niveau d'un nouvel athlète.
    starting_sessions: int = 0
    # Durées de répétition (s) déjà prévues dans la semaine.
    week_formats: frozenset[int] = field(default_factory=frozenset)
    # Vitesse habituelle de l'athlète en sortie longue (km-effort/h).
    long_run_speed_kmh: float | None = None
    # Renfo créé par le générateur ; None : séances fixes (bibliothèque, essais).
    strength: StrengthContext | None = field(default=None, hash=False)

    @classmethod
    def of(cls, favorites=(), avoided=(), recent_sessions=None) -> "VariantPreferences":
        return cls(
            favorites=frozenset(normalize_name(name) for name in favorites),
            avoided=frozenset(normalize_name(name) for name in avoided),
            recent_sessions=recent_sessions,
        )

    def likes(self, name: str) -> bool:
        return normalize_name(name) in self.favorites

    def avoids(self, name: str) -> bool:
        return normalize_name(name) in self.avoided

    def __bool__(self) -> bool:
        return bool(self.favorites or self.avoided)


_CURRENT: ContextVar[VariantPreferences | None] = ContextVar("variant_preferences", default=None)


@contextmanager
def using_preferences(preferences: VariantPreferences | None) -> Iterator[None]:
    token = _CURRENT.set(preferences)
    try:
        yield
    finally:
        _CURRENT.reset(token)


def current_preferences() -> VariantPreferences | None:
    return _CURRENT.get()


def recent_session_count(session_type: str) -> int | None:
    """Séances de ce type faites récemment ; None hors d'une génération réelle."""

    preferences = _CURRENT.get()
    if preferences is None or preferences.recent_sessions is None:
        return None
    return preferences.recent_sessions.get(session_type, 0)


def starting_session_count() -> int:
    preferences = _CURRENT.get()
    return 0 if preferences is None else preferences.starting_sessions


def format_already_planned(work_seconds: frozenset[int]) -> bool:
    """Vrai si une autre séance de la semaine a déjà ces répétitions."""

    preferences = _CURRENT.get()
    return preferences is not None and bool(work_seconds & preferences.week_formats)


def without_avoided(items: Sequence[T], name_of: Callable[[T], str], minimum: int = 1) -> list[T]:
    """Retire les éléments à éviter, s'il en reste assez."""

    preferences = current_preferences()
    if not preferences:
        return list(items)
    kept = [item for item in items if not preferences.avoids(name_of(item))]
    return kept if len(kept) >= min(minimum, len(items)) else list(items)


def rotation(items: Sequence[T], name_of: Callable[[T], str]) -> list[T]:
    """Ordre de rotation : à éviter retirés, favoris présents deux fois."""

    kept = without_avoided(items, name_of)
    preferences = current_preferences()
    if not preferences:
        return kept
    return kept + [item for item in kept if preferences.likes(name_of(item))]


def is_favorite(name: str) -> bool:
    preferences = current_preferences()
    return bool(preferences) and preferences.likes(name)
