from datetime import date, time
from uuid import UUID

from pydantic import (
    BaseModel,
    Field,
    model_validator,
)


RACE_TYPE_PATTERN = (
    "^(trail|road|ultra|other)$"
)

RACE_PRIORITY_PATTERN = (
    "^(primary|training)$"
)

RACE_STATUS_PATTERN = (
    "^(planned|completed|abandoned|not_participated)$"
)


class RaceCreate(BaseModel):
    date: date

    name: str = Field(
        min_length=1,
        max_length=255,
    )

    location: str = Field(
        default="",
        max_length=255,
    )

    race_type: str = Field(
        pattern=RACE_TYPE_PATTERN,
    )

    priority: str = Field(
        default="training",
        pattern=RACE_PRIORITY_PATTERN,
    )

    distance_km: float = Field(
        gt=0,
    )

    elevation_gain_m: float | None = Field(
        default=None,
        ge=0,
    )

    target_time_minutes: int | None = Field(
        default=None,
        ge=1,
    )

    # Heure de départ locale (« 08:30 »), optionnelle.
    start_time: time | None = None

    # Course de préparation : « training », « preparation » ou « rehearsal ».
    race_role: str | None = Field(
        default=None,
        pattern="^(training|preparation|rehearsal|time_trial)$",
    )

    status: str = Field(
        default="planned",
        pattern=RACE_STATUS_PATTERN,
    )

    actual_distance_km: float | None = Field(
        default=None,
        ge=0,
    )

    actual_elevation_gain_m: float | None = Field(
        default=None,
        ge=0,
    )

    actual_time_minutes: int | None = Field(
        default=None,
        ge=0,
    )

    ranking: int | None = Field(
        default=None,
        ge=1,
    )

    notes: str = Field(
        default="",
        max_length=4000,
    )

    activity_id: UUID | None = None

    @model_validator(
        mode="after",
    )
    def validate_result(
        self,
    ):
        if (
            self.status
            == "not_participated"
        ):
            if (
                self.actual_distance_km
                not in {
                    None,
                    0,
                }
            ):
                raise ValueError(
                    (
                        "Une course non participée "
                        "ne peut pas avoir de "
                        "distance réalisée."
                    )
                )

            if (
                self.actual_elevation_gain_m
                not in {
                    None,
                    0,
                }
            ):
                raise ValueError(
                    (
                        "Une course non participée "
                        "ne peut pas avoir de "
                        "dénivelé réalisé."
                    )
                )

            if (
                self.actual_time_minutes
                not in {
                    None,
                    0,
                }
            ):
                raise ValueError(
                    (
                        "Une course non participée "
                        "ne peut pas avoir de "
                        "durée réalisée."
                    )
                )

        return self


class RaceUpdate(RaceCreate):
    pass

class RaceActualResultResponse(BaseModel):
    source: str

    activity_id: UUID | None

    distance_km: float | None
    elevation_gain_m: float | None
    duration_minutes: float | None

    training_load: float | None

class RaceResponse(BaseModel):
    id: UUID
    date: date

    name: str
    location: str

    race_type: str
    priority: str

    distance_km: float
    elevation_gain_m: float | None
    target_time_minutes: int | None
    start_time: time | None = None
    race_role: str | None = None

    status: str

    actual_distance_km: float | None
    actual_elevation_gain_m: float | None
    actual_time_minutes: int | None

    ranking: int | None
    notes: str

    actual_result: RaceActualResultResponse

    activity_id: UUID | None

    planning_warning: str | None = None

class RaceActivityUpdate(BaseModel):
    activity_id: UUID | None


class RaceActivityCandidateResponse(BaseModel):
    id: UUID

    provider: str
    provider_activity_id: str

    name: str
    sport_type: str

    start_at_local: str | None

    moving_time_seconds: int | None

    distance_m: float | None
    elevation_gain_m: float | None

    training_load: float | None
    feel: int | None

class RacePlanSectionResponse(BaseModel):
    title: str
    items: list[str]


class RaceFuelProductResponse(BaseModel):
    name: str
    kind: str
    count: int
    product_id: str | None = None


class RaceIntakeResponse(BaseModel):
    minute: int
    kind: str
    name: str
    caffeine: bool = False


class RaceFuelResponse(BaseModel):
    """Ravitaillement : tuile de la page d'une course, frise de la page Nutrition."""

    carbs_min_per_hour: int
    carbs_max_per_hour: int
    quantities: list[RaceFuelProductResponse] = []
    # Plan détaillé, seulement avec les produits de l'athlète.
    minutes: int | None = None
    carbs_target: int | None = None
    sodium_per_hour: int | None = None
    sodium_target: int | None = None
    fluids_per_hour_ml: int | None = None
    schedule: list[RaceIntakeResponse] = []
    drink_minutes: list[int] = []
    spare_kind: str | None = None


class RacePlanEffortResponse(BaseModel):
    """Sortie sur laquelle repose le temps estimé."""

    name: str
    day: date
    distance_km: float
    elevation_gain_m: int
    moving_minutes: int
    provider: str
    provider_activity_id: str


class RacePlanResponse(BaseModel):
    race_id: UUID
    km_effort: float | None = None
    days_until: int
    estimated_time_min_minutes: int | None = None
    estimated_time_max_minutes: int | None = None
    recommended_time_minutes: int | None = None
    required_vma_percent: int | None = None
    verdict: str | None = None
    summary: str
    sections: list[RacePlanSectionResponse]
    first_hour_max_bpm: int | None = None
    fuel: RaceFuelResponse | None = None
    reference_efforts: list[RacePlanEffortResponse] = []
