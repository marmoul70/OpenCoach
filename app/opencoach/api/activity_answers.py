"""Réponses des routes d'une sortie : ce que l'écran reçoit, vérifié par le serveur.

Un champ absent ici n'est pas envoyé ; un champ manquant ou du mauvais type fait échouer les tests.
Les types de l'écran (``schema.ts``) en sont tirés.
"""

from typing import Any, TypedDict


# --- Fiche d'une sortie ---


class LapAnswer(TypedDict):
    label: str | None
    type: str | None
    distance_m: float | None
    moving_time_seconds: float | None
    elapsed_time_seconds: float | None
    average_speed_mps: float | None
    average_heart_rate: float | None
    max_heart_rate: float | None
    average_cadence: float | None
    elevation_gain_m: float | None


class ZoneTimeAnswer(TypedDict):
    zone: str
    min_bpm: int | None
    max_bpm: int
    seconds: int
    percent: float


class ChartPointAnswer(TypedDict):
    time_seconds: int
    distance_m: float | None
    altitude_m: float | None
    latitude: float | None
    longitude: float | None
    heart_rate: int | None
    pace_seconds_per_km: int | None
    adjusted_pace_seconds_per_km: int | None
    cadence: int | None
    power: int | None


class StreamsViewAnswer(TypedDict):
    available: bool
    laps: list[LapAnswer]
    heart_rate_zones: list[ZoneTimeAnswer]
    chart: list[ChartPointAnswer]


class LinkedSessionAnswer(TypedDict):
    id: str
    title: str
    type: str
    date: str
    status: str


class LinkedRaceAnswer(TypedDict):
    id: str
    name: str
    date: str
    status: str


class CoachAnalysisAnswer(TypedDict):
    summary: str
    observations: list[str]
    advice: list[str]
    metrics: dict[str, float | None]
    split_observation: str | None


class ClimbAnswer(TypedDict):
    kind: str
    start_distance_m: int
    end_distance_m: int
    distance_m: int
    elevation_m: int
    grade_percent: float
    duration_seconds: int
    pace_seconds_per_km: int | None
    adjusted_pace_seconds_per_km: int | None
    vertical_speed_m_per_hour: int | None
    average_heart_rate: int | None


class DistanceEffortAnswer(TypedDict):
    label: str
    distance_m: float
    duration_seconds: int
    pace_seconds_per_km: int
    start_distance_m: int
    average_heart_rate: int | None


class PowerEffortAnswer(TypedDict):
    label: str
    duration_seconds: int
    watts: int


class BestEffortsAnswer(TypedDict):
    distances: list[DistanceEffortAnswer]
    power: list[PowerEffortAnswer]


class AthleteFeelAnswer(TypedDict):
    source: str
    level: int | None
    label: str
    raw: str


class NeighbourAnswer(TypedDict):
    provider: str
    provider_activity_id: str
    name: str


class NavigationAnswer(TypedDict):
    previous: NeighbourAnswer | None
    next: NeighbourAnswer | None


class ActivityShoeAnswer(TypedDict):
    id: str
    model: str
    brand: str | None
    category: str | None
    distance_km: float
    active: bool


class ActivityEquipmentAnswer(TypedDict):
    shoe: ActivityShoeAnswer | None
    shoe_options: list[ActivityShoeAnswer]
    shoe_editable: bool
    watch: str | None


class ActivityDetailAnswer(TypedDict):
    id: str
    provider: str
    provider_activity_id: str
    name: str
    sport_type: str
    start_at: str
    start_at_local: str | None
    distance_m: float | None
    elapsed_time_seconds: float | None
    moving_time_seconds: float | None
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    average_heart_rate: float | None
    max_heart_rate: float | None
    average_speed_mps: float | None
    average_power_w: float | None
    average_cadence: float | None
    average_stride_m: float | None
    calories: float | None
    training_load: float | None
    # Relevé de COROS tel qu'il l'envoie : sa forme lui appartient.
    coros_detail: Any
    coros_record: dict[str, Any] | None
    device_name: str | None
    detail: StreamsViewAnswer
    training_session: LinkedSessionAnswer | None
    race: LinkedRaceAnswer | None
    coach_analysis: CoachAnalysisAnswer | None
    climbs: list[ClimbAnswer]
    best_efforts: BestEffortsAnswer
    athlete_feel: AthleteFeelAnswer | None
    navigation: NavigationAnswer
    equipment: ActivityEquipmentAnswer


class WatchLapsAnswer(TypedDict):
    laps: list[LapAnswer]


class ActivityWeatherItem(TypedDict):
    temperature_c: float | None
    temperature_min_c: float | None
    temperature_max_c: float | None
    apparent_temperature_c: float | None
    humidity_percent: float | None
    precipitation_mm: float | None
    wind_speed_kmh: float | None
    wind_direction_deg: float | None
    weather_code: int | None


class ActivityWeatherAnswer(TypedDict):
    available: bool
    location: str | None
    weather: ActivityWeatherItem | None


class RecordAnswer(TypedDict):
    kind: str
    label: str
    title: str
    text: str


class ActivityRecordsAnswer(TypedDict):
    records: list[RecordAnswer]


class PreviewAnswer(TypedDict):
    """Vignette : tracé GPS ou profil cardiaque."""

    track: list[tuple[float, float]] | None
    heart_rate: list[float] | None


# --- Autres passages et comparaison ---


class PassageEffortAnswer(TypedDict):
    activity_id: str
    provider: str
    provider_activity_id: str
    name: str
    date: str
    duration_seconds: int
    current: bool


class PassageRankingAnswer(TypedDict):
    count: int
    rank: int
    efforts: list[PassageEffortAnswer]


class SegmentPassagesAnswer(PassageRankingAnswer):
    kind: str
    start_distance_m: int
    end_distance_m: int


class ActivityPassagesAnswer(TypedDict):
    segments: list[SegmentPassagesAnswer]
    route: PassageRankingAnswer | None


class CompareCardAnswer(TypedDict):
    id: str
    provider: str
    provider_activity_id: str
    name: str
    date: str
    sport_type: str
    distance_km: float | None
    moving_seconds: float | None
    pace_s_per_km: float | None
    elevation_gain_m: int | None
    average_heart_rate: int | None
    average_cadence: int | None


class CompareCandidatesAnswer(TypedDict):
    same_place: list[CompareCardAnswer]
    recent: list[CompareCardAnswer]


class ComparePointAnswer(TypedDict):
    km: float
    pace_a: float | None
    pace_b: float | None
    hr_a: float | None
    hr_b: float | None
    gap_s: float | None


class CompareSegmentAnswer(TypedDict):
    kind: str
    start_km: float
    end_km: float
    elevation_m: float | None
    seconds_a: int
    seconds_b: int


class ComparisonAnswer(TypedDict):
    a: CompareCardAnswer
    b: CompareCardAnswer
    same_route: bool
    summary: str
    points: list[ComparePointAnswer]
    segments: list[CompareSegmentAnswer]


# --- Modifications et imports ---


class ActivitySportAnswer(TypedDict):
    sport_type: str


class ActivityNameAnswer(TypedDict):
    name: str


class SavedActivityRoute(TypedDict):
    id: str
    name: str
    created: bool
    complete: bool


class DetailStatusAnswer(TypedDict):
    status: str


class FileImportAnswer(TypedDict):
    activity_id: str
    provider: str
    provider_activity_id: str
    name: str
    created: bool
    linked_race: bool
    message: str
