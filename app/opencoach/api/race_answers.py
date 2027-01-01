"""Réponses des routes d'une course : ce que l'écran reçoit, vérifié par le serveur.

Un champ absent ici n'est pas envoyé ; un champ manquant ou du mauvais type fait échouer les tests.
Les types de l'écran (``schema.ts``) en sont tirés.
"""

from typing import NotRequired, TypedDict


class MealAnswer(TypedDict):
    time: str
    title: str
    foods: list[str]
    tip: str | None
    swap: str | None
    last_meal: bool


class MealDayAnswer(TypedDict):
    date: str
    label: str
    advice: str
    meals: list[MealAnswer]


class RaceMealsAnswer(TypedDict):
    days_until: int
    start_assumed: bool
    weight_assumed: bool
    summary: str
    notes: list[str]
    days: list[MealDayAnswer]


class SleepNightAnswer(TypedDict):
    morning: str
    label: str
    target_minutes: int
    advice: str
    bedtime: str | None
    measured_minutes: int | None
    score: float | None


class RaceSleepAnswer(TypedDict):
    usual_minutes: int
    usual_measured: bool
    wake_at: str
    nights: list[SleepNightAnswer]


class EditionAnswer(TypedDict):
    id: str
    name: str
    date: str
    status: str
    time_minutes: float | None
    ranking: int | None
    distance_km: float
    elevation_gain_m: float | None


class PreviousEditionAnswer(TypedDict):
    previous: EditionAnswer | None
    lines: list[str]


class AcclimatizationAnswer(TypedDict):
    kind: str
    level: str
    title: str
    summary: str
    status: str | None
    start_on: str | None
    stop_on: str | None
    lines: list[str]


class RaceAcclimatizationAnswer(TypedDict):
    items: list[AcclimatizationAnswer]


class RaceForecastAnswer(TypedDict):
    temperature_c: float | None
    temperature_min_c: float | None
    temperature_max_c: float | None
    apparent_temperature_c: float | None
    humidity_percent: float | None
    precipitation_mm: float | None
    precipitation_probability: float | None
    wind_speed_kmh: float | None
    wind_direction_deg: float | None
    weather_code: int | None
    start_time: str
    end_time: str


class RaceClimateAnswer(TypedDict):
    period: str
    years: int
    temperature_min_c: int
    temperature_max_c: int
    coldest_c: int
    hottest_c: int
    rain_day_share: float | None
    wind_max_kmh: int | None


class RaceWeatherAnswer(TypedDict):
    status: str
    days_until: int
    horizon_days: int
    # Prévisions (dans les 16 jours).
    location: NotRequired[str]
    start_time_known: NotRequired[bool]
    weather: NotRequired[RaceForecastAnswer]
    advice: NotRequired[list[str]]
    fluids_per_hour_ml: NotRequired[int | None]
    # Avant : météo habituelle de la période.
    climate: NotRequired[RaceClimateAnswer]
    climate_lines: NotRequired[list[str]]


class RaceGearItemAnswer(TypedDict):
    category: str
    label: str
    level: str
    reason: str
    often_mandatory: bool
    owned: list[str]


class RaceGearAnswer(TypedDict):
    duration_minutes: int
    weather_used: bool
    items: list[RaceGearItemAnswer]
