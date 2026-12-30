from datetime import datetime
from datetime import date
from uuid import UUID

from pydantic import BaseModel, Field

class TrainingSessionCreate(BaseModel):
    date: date

    type: str = Field(
        default="supplementary",
        min_length=1,
        max_length=50,
    )

    sport_type: str = Field(
        min_length=1,
        max_length=100,
    )

    title: str = Field(
        min_length=1,
        max_length=255,
    )

    description: str = Field(
        default="",
        max_length=2000,
    )

    duration_minutes: int = Field(
        ge=1,
        le=1440,
    )

    distance_km: float | None = Field(
        default=None,
        ge=0,
    )

    elevation_gain_m: float | None = Field(
        default=None,
        ge=0,
    )

    intensity: str = Field(
        default="",
        max_length=100,
    )

    heart_rate_zone: str | None = Field(
        default=None,
        max_length=100,
    )

    status: str = Field(
        default="completed",
        pattern="^(planned|completed|skipped)$",
    )

    activity_id: UUID | None = None
    intervals_external_id: str | None = None
    intervals_event_id: str | None = None
    intervals_sync_status: str | None = None
    intervals_last_synced_at: datetime | None = None
    intervals_payload_hash: str | None = None
    intervals_sync_error: str | None = None


class TrainingSessionResponse(BaseModel):
    id: UUID
    date: date
    type: str
    title: str
    sport_type: str
    description: str
    duration_minutes: int
    distance_km: float | None
    elevation_gain_m: float | None
    intensity: str
    heart_rate_zone: str | None
    status: str
    activity_id: UUID | None
    prescription: dict | None = None

    intervals_external_id: str | None = None
    intervals_event_id: str | None = None
    intervals_sync_status: str | None = None
    intervals_last_synced_at: datetime | None = None
    intervals_payload_hash: str | None = None
    intervals_sync_error: str | None = None

    coros_sync_status: str | None = None
    coros_scheduled_date: date | None = None
    coros_sync_started_at: datetime | None = None
    coros_last_synced_at: datetime | None = None
    coros_sync_error: str | None = None
    # Séance en plus, pas sur une montre : l'athlète peut la supprimer.
    deletable: bool = False


class TrainingSessionStatusUpdate(BaseModel):
    status: str = Field(
        pattern="^(planned|completed|skipped)$",
    )


class TrainingSessionActivityUpdate(BaseModel):
    activity_id: UUID | None


class TrainingActivityCandidateResponse(BaseModel):
    id: UUID
    provider: str
    provider_activity_id: str
    name: str
    sport_type: str
    start_at_local: str | None
    moving_time_seconds: int | None
    distance_m: float | None
    elevation_gain_m: float | None
    feel: int | None

    match_score: float
    best_match: bool

    sport_matches: bool

    sport_score: float
    distance_score: float | None
    duration_score: float | None
    elevation_score: float | None

class TrainingEquipmentShoeResponse(BaseModel):
    id: str
    brand: str | None = None
    model: str
    category: str | None = None
    preferred: bool


class TrainingEquipmentProposalResponse(BaseModel):
    activity_id: UUID
    activity_category: str
    selected_shoe_id: str | None
    shoes: list[TrainingEquipmentShoeResponse]


class TrainingAvailableActivityResponse(BaseModel):
    id: UUID
    provider: str
    provider_activity_id: str
    name: str
    sport_type: str

    start_at_local: str | None = None

    moving_time_seconds: int | None = None
    distance_m: float | None = None
    elevation_gain_m: float | None = None

    training_load: float | None = None
    feel: int | None = None


class TrainingSessionValidateRequest(BaseModel):
    """Activité et matériel choisis par l'athlète."""

    activity_id: UUID
    shoe_id: str | None = None


class SessionExecutionMetricResponse(BaseModel):
    key: str
    label: str

    importance: str
    status: str

    target_minimum: float | None = None
    target_maximum: float | None = None
    unit: str | None = None

    actual_value: float | None = None
    delta: float | None = None
    delta_percent: float | None = None

    message: str | None = None


class RepetitionPaceResponse(BaseModel):
    number: int
    seconds: int
    distance_m: int
    pace: int
    flat_pace: int | None = None
    heart_rate: int | None = None
    status: str
    gap: int


class RepetitionReviewResponse(BaseModel):
    """Allure de chaque répétition, en secondes par kilomètre."""

    fastest: int
    slowest: int
    rows: list[RepetitionPaceResponse]
    summary: str


class CoachNextSessionResponse(BaseModel):
    id: str | None = None
    date: date
    title: str
    duration_minutes: int | None = None


class CoachNoteResponse(BaseModel):
    """Le mot du coach après la séance (débriefs depuis 1.47.0)."""

    status: str
    headline: str
    summary: str | None = None
    points: list[str] = []
    # « Ta forme » et « Face à ta course » (débriefs depuis 1.135.0).
    form: str | None = None
    race: str | None = None
    next_step: str | None = None
    next_session: CoachNextSessionResponse | None = None


class SessionDebriefInsightsResponse(BaseModel):
    """Contexte, comparaison et suite (débriefs depuis le 2026-12-12)."""

    coach: CoachNoteResponse | None = None

    context: list[str] = []
    comparison: str | None = None
    next_step: str | None = None
    repetitions: RepetitionReviewResponse | None = None


class SessionExecutionDebriefResponse(BaseModel):
    id: UUID

    training_session_id: UUID
    activity_id: UUID

    goal_type: str
    overall_status: str
    technical_status: str | None

    objective: str

    metrics: list[
        SessionExecutionMetricResponse
    ]

    strengths: list[str]
    attention_points: list[str]

    debriefing: str

    derived_results: list[
        dict
    ]

    analyzed_at: datetime

    insights: SessionDebriefInsightsResponse | None = None


class TrainingSessionValidationResponse(BaseModel):
    session: TrainingSessionResponse
    analysis: SessionExecutionDebriefResponse


class SessionGuidanceIntensityTargetResponse(
    BaseModel
):
    reference: str
    label: str

    minimum: float
    maximum: float

    unit: str

    speed_min_kmh: float | None = None
    speed_max_kmh: float | None = None

    pace_fastest_seconds_per_km: float | None = None
    pace_slowest_seconds_per_km: float | None = None


class SessionGuidanceIntervalResponse(BaseModel):
    work: str
    recovery: str | None = None


class SessionGuidanceStepResponse(
    BaseModel
):
    title: str
    description: str

    duration_minutes: int | None = None

    intensity_target: str | None = None
    heart_rate_target: str | None = None

    intensity_targets: list[
        SessionGuidanceIntensityTargetResponse
    ] = Field(
        default_factory=list
    )

    repetitions: int | None = None

    work_distance_meters: int | None = None

    repetition_fast_seconds: float | None = None
    repetition_slow_seconds: float | None = None

    recovery_description: str | None = None

    intervals: list[SessionGuidanceIntervalResponse] = Field(default_factory=list)
    interval_rounds: int = 1
    work_total: str | None = None

    # Repère principal (celui de la montre) : "pace", "heart_rate" ou "rpe".
    guide: str = "heart_rate"
    cue: str | None = None


class SessionPersonalAdviceResponse(
    BaseModel
):
    category: str
    title: str
    message: str


class StrengthExerciseResponse(BaseModel):
    name: str
    sets: int
    reps: str
    how: str | None = None
    avoid: str | None = None
    # Comment respirer pendant l'exercice.
    breath: str | None = None


class SessionBriefTileResponse(BaseModel):
    category: str
    title: str
    detail: str
    text: str


class SessionBriefResponse(BaseModel):
    """L'essentiel d'une séance à faire."""

    key_title: str | None = None
    key_detail: str | None = None
    key_alert: bool = False
    tiles: list[SessionBriefTileResponse] = Field(default_factory=list)
    fuel_minutes: list[int] = Field(default_factory=list)


class SessionGuidanceResponse(
    BaseModel
):
    session_type: str

    objective: str
    coach_rationale: str

    terrain_recommendation: str

    preparation: list[str]

    warmup: list[
        SessionGuidanceStepResponse
    ]

    main_set: list[
        SessionGuidanceStepResponse
    ]

    cooldown: list[
        SessionGuidanceStepResponse
    ]

    execution_advice: list[str]

    warnings: list[str]

    analysis_targets: list[str]

    personal_advice: list[
        SessionPersonalAdviceResponse
    ] = Field(
        default_factory=list
    )

    # Absent pour une séance déjà faite ou annulée.
    brief: SessionBriefResponse | None = None

    # Séance de renforcement détaillée : sert au mode guidé.
    exercises: list[StrengthExerciseResponse] = Field(default_factory=list)
    # Échauffement guidé du renforcement, enchaîné avant les exercices.
    warmup_exercises: list[StrengthExerciseResponse] = Field(default_factory=list)

    # Gammes à faire à la fin de l'échauffement (clé de ``/api/coach/drills``).
    drills: str | None = None

