from datetime import date
from uuid import UUID

from pydantic import BaseModel


class RaceDebriefSectionResponse(BaseModel):
    index: int
    kind: str
    start_km: float
    end_km: float
    planned_minutes: float
    actual_minutes: float
    delta_minutes: float


class RaceDebriefTerrainResponse(BaseModel):
    kind: str
    planned_minutes: float
    actual_minutes: float
    delta_minutes: float


class RaceDebriefAidStopResponse(BaseModel):
    name: str
    km: float
    minutes: float


class RaceDebriefPacingResponse(BaseModel):
    first_half_minutes: float
    second_half_minutes: float
    split_ratio: float
    planned_split_ratio: float | None


class RaceDebriefRecoveryResponse(BaseModel):
    easy_days: int
    intensity_from: date
    items: list[str]


class RaceDebriefNextRaceResponse(BaseModel):
    id: UUID
    name: str
    date: date
    estimated_time_min_minutes: int | None
    estimated_time_max_minutes: int | None
    target_time_minutes: int | None
    verdict: str | None


class RaceDebriefResponse(BaseModel):
    race_id: UUID
    status: str = "completed"
    distance_km: float | None = None
    verdict: str | None
    headline: str
    race_minutes: float | None
    target_minutes: int | None
    estimated_time_min_minutes: int | None
    estimated_time_max_minutes: int | None
    delta_target_minutes: float | None
    stop_minutes: float | None
    sections: list[RaceDebriefSectionResponse]
    pacing: RaceDebriefPacingResponse | None
    highlights: list[str]
    # Lecture de la sortie associée : intensité, dérive, cadence, ressenti.
    activity_notes: list[str] = []
    recovery: RaceDebriefRecoveryResponse | None
    next_race: RaceDebriefNextRaceResponse | None
    # Écart par terrain et arrêts aux ravitos (absents des bilans d'avant la version 3).
    terrain: list[RaceDebriefTerrainResponse] = []
    aid_stops: list[RaceDebriefAidStopResponse] = []
