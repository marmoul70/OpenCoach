"""Notification du matin : forme du jour, consigne de séance, météo.

Envoyée une fois par jour, dès que les mesures de la nuit sont arrivées
(ou à la dernière collecte de la matinée si elles manquent). Elle reprend
le briefing du coach, ajoute la météo de la journée et, si la séance
mérite d'être ajustée, invite à remplir le check-in.

Règles déterministes, aucun appel à un modèle de langage.
"""

from __future__ import annotations

from dataclasses import dataclass

from opencoach.planning.holidays import EASY_RUN_OFFER
from opencoach.weather.models import HourlyWeather


MORNING_TITLE_PREFIX = "Ce matin"
MORNING_URL = "/"
CHECKIN_URL = "/feeling"

# Récupération, forme COROS, séance(s), check-in : le briefing complet
# tient en quatre lignes ; au-delà, le téléphone tronquerait le texte.
MAX_BRIEFING_LINES = 4

_PERIODS = (
    ("le matin", 6, 12),
    ("à midi", 12, 14),
    ("l'après-midi", 14, 18),
    ("en soirée", 18, 22),
)

_RAIN_PROBABILITY = 50
_WINDY_KMH = 35


@dataclass(frozen=True, slots=True)
class MorningBriefing:
    title: str
    body: str
    url: str


def build_morning_briefing(
    *,
    score: float | None,
    briefing_lines: tuple[str, ...],
    weather_hours: tuple[HourlyWeather, ...] = (),
    current_hour: int = 8,
    checkin_hint: bool = False,
    night_missing: bool = False,
    return_headline: str | None = None,
    rest_day: bool = False,
    night_remark: str | None = None,
    holiday: str | None = None,
) -> MorningBriefing:
    title = (
        f"{MORNING_TITLE_PREFIX} · forme {round(score)}\u00a0%"
        if score is not None
        else f"{MORNING_TITLE_PREFIX} · ton programme"
    )

    parts: list[str] = []
    if return_headline:
        parts.append(return_headline)
    if night_missing:
        parts.append(
            "Les mesures de ta nuit ne sont pas arrivées : "
            "forme estimée sur les jours précédents."
        )
    parts.extend(briefing_lines[:MAX_BRIEFING_LINES])
    if night_remark:
        parts.append(night_remark)
    # Le briefing du jour le dit souvent déjà : jamais deux fois.
    if holiday:
        # Jour de fête : jamais de séance, une sortie facile en option seulement.
        parts = [line for line in parts if "Pas de séance prévue" not in line]
        parts.append(f"{holiday} : {EASY_RUN_OFFER[0].lower()}{EASY_RUN_OFFER[1:]}")
    elif rest_day and not any("Pas de séance prévue" in line for line in parts):
        parts.append("Pas de séance prévue aujourd'hui : profite du repos.")
    weather = weather_line(weather_hours, current_hour=current_hour)
    if weather:
        parts.append(weather)
    if checkin_hint:
        parts.append(
            "Dis au coach comment tu te sens : tu pourras inverser ou annuler la séance."
        )

    return MorningBriefing(
        title=title,
        body=" ".join(parts) or "Ouvre OpenCoach pour voir ta journée.",
        url=CHECKIN_URL if checkin_hint else MORNING_URL,
    )


def weather_line(
    hours: tuple[HourlyWeather, ...],
    *,
    current_hour: int,
) -> str | None:
    """Résumé de la journée restante : températures, pluie, vent."""

    day = [
        hour
        for hour in hours
        if current_hour <= hour.time.hour < 22
    ]
    if not day:
        return None

    low = round(min(hour.temperature for hour in day))
    high = round(max(hour.temperature for hour in day))
    temperatures = f"{low} °C" if low == high else f"{low} à {high} °C"

    wet = _periods_where(day, lambda hour: hour.precipitation_probability >= _RAIN_PROBABILITY)
    dry = [
        name
        for name, start, end in _PERIODS
        if any(start <= hour.time.hour < end for hour in day) and name not in wet
    ]

    if not wet:
        sky = "temps sec"
    elif dry:
        sky = f"pluie probable {_join(wet)} : vise {dry[0]}"
    else:
        sky = "pluie probable toute la journée"

    line = f"Météo : {temperatures}, {sky}"
    if max(hour.wind_speed for hour in day) >= _WINDY_KMH:
        line += ", vent soutenu"
    if low <= 0:
        line += ", risque de verglas"
    return line + "."


def _periods_where(hours, predicate) -> list[str]:
    return [
        name
        for name, start, end in _PERIODS
        if any(start <= hour.time.hour < end and predicate(hour) for hour in hours)
    ]


def _join(items: list[str]) -> str:
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " et " + items[-1]
