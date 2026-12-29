"""Matériel conseillé pour une course.

Règles déterministes, à partir du profil de la course (distance, D+,
durée estimée, heure de départ, saison) et de la météo prévue quand elle
est connue (dès J-16). Le règlement de la course fait foi : une partie
de ce matériel y est souvent obligatoire en trail.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from opencoach.equipment.gear_catalog import GEAR_CATEGORIES

ESSENTIAL = "essential"
ADVISED = "advised"
USEFUL = "useful"

# Lever et coucher du soleil approximatifs en France (heure locale), par mois.
_SUNRISE = {1: "08:25", 2: "07:55", 3: "07:10", 4: "07:15", 5: "06:25", 6: "06:00",
            7: "06:15", 8: "06:50", 9: "07:30", 10: "08:10", 11: "07:50", 12: "08:20"}
_SUNSET = {1: "17:15", 2: "18:00", 3: "19:15", 4: "20:30", 5: "21:10", 6: "21:45",
           7: "21:40", 8: "21:00", 9: "20:00", 10: "18:50", 11: "17:15", 12: "17:00"}
_COLD_MONTHS = {11, 12, 1, 2, 3}
DEFAULT_START = time(8, 0)


@dataclass(frozen=True)
class RaceGearInput:
    race_date: date
    race_type: str
    distance_km: float
    elevation_gain_m: float | None
    duration_minutes: float
    start_time: time | None = None
    # Prévisions (``race_forecast``) si la course est dans l'horizon.
    weather: dict | None = None


@dataclass(frozen=True)
class GearRecommendation:
    category: str
    label: str
    level: str
    reason: str
    # Souvent exigé par le règlement des trails.
    often_mandatory: bool = False
    owned: tuple[str, ...] = field(default_factory=tuple)


def is_trail(race: RaceGearInput) -> bool:
    gain = race.elevation_gain_m or 0.0
    return race.race_type in {"trail", "ultra"} or (race.distance_km > 0 and gain / race.distance_km >= 10.0)


def _clock(value: str) -> time:
    hours, minutes = value.split(":")
    return time(int(hours), int(minutes))


def sun_times(day: date) -> tuple[time, time]:
    """Lever et coucher du soleil approximatifs (France, heure locale) pour ce jour."""

    return _clock(_SUNRISE[day.month]), _clock(_SUNSET[day.month])


def runs_in_dark(race: RaceGearInput) -> bool:
    """Départ avant le lever ou arrivée estimée après le coucher du soleil."""

    start = datetime.combine(race.race_date, race.start_time or DEFAULT_START)
    end = start + timedelta(minutes=race.duration_minutes)
    rise, set_ = sun_times(race.race_date)
    sunrise = datetime.combine(race.race_date, rise)
    sunset = datetime.combine(race.race_date, set_)
    return start < sunrise or end > sunset


def race_gear_checklist(
    race: RaceGearInput,
    owned: dict[str, list[str]] | None = None,
) -> list[GearRecommendation]:
    """Liste ordonnée (essentiel, conseillé, utile) ; ``owned`` = catégorie → objets possédés."""

    owned = owned or {}
    trail = is_trail(race)
    hours = race.duration_minutes / 60
    gain = race.elevation_gain_m or 0.0
    weather = race.weather or {}
    t_min = weather.get("temperature_min_c")
    t_max = weather.get("temperature_max_c")
    rain = weather.get("precipitation_probability")
    known = bool(weather)
    cold = (t_min is not None and t_min < 5) or (not known and race.race_date.month in _COLD_MONTHS)
    freezing = (t_min is not None and t_min <= 0) or (not known and race.race_date.month in {12, 1, 2})
    wet = rain is not None and rain >= 50
    hot = t_max is not None and t_max >= 24
    long_trail = trail and (race.distance_km >= 20 or hours >= 2.5)
    items: list[tuple[str, str, str, bool]] = []

    def add(category: str, level: str, reason: str, often_mandatory: bool = False) -> None:
        if all(existing[0] != category for existing in items):
            items.append((category, level, reason, often_mandatory))

    if trail:
        add("trail_shoes", ESSENTIAL, "Accroche et protection sur sentier.")
    else:
        add("road_shoes", ESSENTIAL, "Celles de tes sorties rapides, déjà rodées.")

    if runs_in_dark(race) or hours >= 10:
        add("headlamp", ESSENTIAL, "Une partie de la course se fait sans lumière du jour (piles chargées, réserve).", trail)

    if long_trail:
        add("hydration_vest", ESSENTIAL, f"Environ {hours:.0f} h d'effort : eau, ravitaillement et matériel à porter.")
        add("waterproof_jacket", ESSENTIAL if (wet or cold) else ADVISED,
            "Pluie prévue." if wet else "La météo change vite en montagne.", True)
        add("survival_blanket", ADVISED, "En cas d'arrêt forcé loin d'un poste de secours.", True)
        add("whistle", ADVISED, "Pour signaler un problème.", True)
        add("cup", ADVISED, "Les ravitos sans gobelet jetable sont de plus en plus fréquents.", True)
    elif wet:
        add("waterproof_jacket", ADVISED, "Pluie prévue pendant la course.")

    if trail and (gain >= 1500 or (race.distance_km > 0 and gain / race.distance_km >= 40)):
        add("poles", ADVISED, f"{gain:.0f} m D+ : les bâtons soulagent les jambes en montée (vérifie qu'ils sont autorisés).")

    if cold:
        add("warm_layer", ESSENTIAL if long_trail else ADVISED,
            f"{t_min:.0f} °C au plus froid." if t_min is not None else "Course en saison froide.", long_trail)
        add("gloves_hat", ADVISED, "Les extrémités refroidissent vite, surtout en descente.")
        if long_trail and (wet or freezing):
            add("waterproof_pants", USEFUL, "Froid et humidité sur une longue durée.")
    if trail and freezing and gain >= 800:
        add("microspikes", USEFUL, "Neige ou verglas possibles sur les hauteurs.")

    if hot:
        add("cap_sunglasses", ADVISED, f"Jusqu'à {t_max:.0f} °C : protège-toi du soleil.")
        add("flasks", ADVISED if not long_trail else USEFUL, "Boire régulièrement entre les ravitos.")
    elif not long_trail and hours >= 1.5:
        add("flasks", USEFUL, "Pour boire à ton rythme entre les ravitos.")

    if not trail:
        add("race_belt", USEFUL, "Dossard sans épingles, visible et stable.")
    if long_trail and hours >= 5:
        add("first_aid", USEFUL, "Pansements anti-ampoules et bande.")

    order = {ESSENTIAL: 0, ADVISED: 1, USEFUL: 2}
    labels = {**GEAR_CATEGORIES, "trail_shoes": "Chaussures de trail", "road_shoes": "Chaussures de route"}
    return [
        GearRecommendation(
            category=category,
            label=labels[category],
            level=level,
            reason=reason,
            often_mandatory=mandatory,
            owned=tuple(owned.get(category, ())),
        )
        for category, level, reason, mandatory in sorted(items, key=lambda item: order[item[1]])
    ]
