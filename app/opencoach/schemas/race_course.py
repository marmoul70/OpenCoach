from uuid import UUID

from pydantic import BaseModel


class RaceCourseSectionResponse(BaseModel):
    index: int
    kind: str
    start_km: float
    end_km: float
    distance_km: float
    elevation_gain_m: float
    elevation_loss_m: float
    start_elevation_m: float | None
    end_elevation_m: float | None
    average_grade_percent: float | None
    minutes: float | None
    arrival_minutes: float | None
    advice: str


class RaceCourseWaypointResponse(BaseModel):
    name: str
    kind: str
    distance_km: float
    latitude: float
    longitude: float
    arrival_minutes: float | None
    advice: str | None


class RaceCourseResponse(BaseModel):
    race_id: UUID
    file_name: str
    distance_km: float
    elevation_gain_m: float | None
    elevation_loss_m: float | None
    total_minutes: float | None
    # target : objectif de l'athlète ; estimate : estimation du coach.
    time_basis: str | None
    # Sorties détaillées ayant calé les montées/descentes (None : modèle général).
    pace_activity_count: int | None = None
    # Seconde moitié prévue plus lente, d'après les sorties d'au moins 2 h 30.
    slowdown_percent: int | None = None
    slowdown_outing_count: int | None = None
    # Eau par heure majorée pour la chaleur prévue le jour J (dès J-16).
    heat_fluids_per_hour_ml: int | None = None
    heat_temperature_max_c: float | None = None
    # [[km, altitude]] pour le profil.
    profile: list[list[float | None]]
    # [[latitude, longitude, km]] pour la carte.
    track: list[list[float]]
    sections: list[RaceCourseSectionResponse]
    waypoints: list[RaceCourseWaypointResponse]
