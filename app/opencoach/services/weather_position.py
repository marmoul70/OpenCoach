"""Lieu de la météo de l'athlète : le domicile s'il est renseigné, sinon la ville.

Même règle que l'écran (`modules/weather/weatherPlace.ts`) : briefing du matin,
rappel de la veille et « Pour toi » regardent le ciel au même endroit que la page Météo.
"""

from __future__ import annotations

from typing import Protocol


class _Located(Protocol):
    latitude: float | None
    longitude: float | None
    home_latitude: float | None
    home_longitude: float | None


def weather_position(profile: _Located | None) -> tuple[float, float] | None:
    if profile is None:
        return None
    if profile.home_latitude is not None and profile.home_longitude is not None:
        return profile.home_latitude, profile.home_longitude
    if profile.latitude is not None and profile.longitude is not None:
        return profile.latitude, profile.longitude
    return None
