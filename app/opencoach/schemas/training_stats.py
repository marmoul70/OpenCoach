from datetime import date

from pydantic import BaseModel


class TrainingStatsResponse(BaseModel):
    """Statistiques d'entraînement réellement effectué."""

    start_date: date
    end_date: date

    activities_count: int
    manual_sessions_count: int
    sessions_count: int

    total_duration_minutes: int
    total_distance_km: float
    total_elevation_gain_m: float

    measured_load: float
    estimated_load: float
    total_load: float


class TrendWeekResponse(BaseModel):
    week_start: date
    running_km: float
    elevation_gain_m: float
    running_minutes: float
    total_minutes: float
    sessions: int
    training_load: float | None
    fitness_ctl: float | None
    fatigue_atl: float | None
    resting_hr: float | None
    hrv: float | None
    pace_at_reference_hr: float | None


class FitnessPointResponse(BaseModel):
    date: date
    vo2max: float | None
    threshold_pace_seconds_per_km: float | None


class TrainingTrendsResponse(BaseModel):
    weeks: list[TrendWeekResponse]
    fitness: list[FitnessPointResponse]
    reference_hr: int
    summary: list[str]


class FeelingLoadDayResponse(BaseModel):
    day: date
    load: float
    energy: int | None = None
    wellness: int | None = None


class FeelingLoadResponse(BaseModel):
    days: list[FeelingLoadDayResponse]
    insight: str | None = None
    # Énergie ou bien-être en baisse : remarque affichée en orange.
    attention: bool = False


class RegularityDayResponse(BaseModel):
    day: date
    load: float
    level: int


class RegularityResponse(BaseModel):
    days: list[RegularityDayResponse]
    streak_weeks: int
    active_days: int


class TotalsResponse(BaseModel):
    activities: int
    distance_km: float
    races: int
    first_activity: str | None = None


class YearBestResponse(BaseModel):
    label: str
    distance_m: float
    duration_seconds: int
    day: date
    activity_id: str
    provider: str
    provider_activity_id: str
    monthly: list[int | None]


class BestEffortsResponse(BaseModel):
    year: int
    efforts: list[YearBestResponse]


class EnduranceOutingResponse(BaseModel):
    day: date
    minutes: int
    drift_percent: float
    temperature_c: float | None = None
    hot: bool


class RecoveryHeartRatePoint(BaseModel):
    day: date
    start_bpm: int
    two_min_bpm: int
    drop_bpm: int


class RecoveryHeartRateResponse(BaseModel):
    readings: list[RecoveryHeartRatePoint]
    # None tant qu'il n'y a pas assez de relevés pour comparer.
    recent_drop: float | None = None
    usual_drop: float | None = None
    trend: str | None = None
    message: str | None = None


class EnduranceResponse(BaseModel):
    outings: list[EnduranceOutingResponse]
    # None sans 3 sorties longues comparables.
    recent_percent: float | None = None
    previous_percent: float | None = None
    message: str | None = None
    # Hors de la plage : endurance fragile (dérive > 10 %) ou qui se dégrade (affiché en orange).
    attention: bool = False


class LoadMonitoringResponse(BaseModel):
    """Charge aiguë / chronique (ACWR) et monotonie des 7 derniers jours."""

    acwr: float | None
    acwr_level: str
    monotony: float | None
    monotony_high: bool
    strain: float | None
    message: str
    ctl: float | None
    atl: float | None
