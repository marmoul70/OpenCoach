"""Réponses des routes d'une séance : ce que l'écran reçoit, vérifié par le serveur.

Un champ absent ici n'est pas envoyé ; un champ manquant ou du mauvais type fait échouer les tests.
Les types de l'écran (``schema.ts``) en sont tirés.
"""

from typing import NotRequired, TypedDict


class ChangeSessionAnswer(TypedDict):
    id: str
    title: str
    date: str
    duration_minutes: int
    major: bool
    on_watch: bool


class ChangeOptionAnswer(TypedDict):
    kind: str
    date: str
    other: ChangeSessionAnswer | None
    warnings: list[str]
    recommended: bool
    score: int | None
    planned_types: list[str]


class ChangeOptionsAnswer(TypedDict):
    session: ChangeSessionAnswer
    unavailable: bool
    cancel_recommended: bool
    options: list[ChangeOptionAnswer]


class WatchRemoval(TypedDict):
    title: str
    date: str


class ChangeAnswer(TypedDict):
    session: ChangeSessionAnswer
    other: ChangeSessionAnswer | None
    watch_updated: list[str]
    watch_manual: list[str]
    watch_remove: list[WatchRemoval]


class SwapOptionAnswer(TypedDict):
    key: str
    kind: str
    type: str
    title: str
    description: str | None
    summary: str
    duration_minutes: int
    distance_km: float | None
    intensity: str | None


class SwapOptionsAnswer(TypedDict):
    options: list[SwapOptionAnswer]


class StepRowAnswer(TypedDict):
    kind: str
    label: str
    planned: str
    planned_target: str | None
    done: str
    heart_rate: str | None
    pace: str | None
    verdict: str
    note: str | None


class StepReviewAnswer(TypedDict):
    source: str
    summary: str
    planned_total: str
    done_total: str
    notes: list[str]
    rows: list[StepRowAnswer]


class SessionStepsAnswer(TypedDict):
    review: StepReviewAnswer | None
    heart_rate_issue: NotRequired[str | None]


class FieldTestScheduled(TypedDict):
    session_id: str


class FieldTestResultAnswer(TypedDict):
    vma_kmh: float | None
    threshold_heart_rate: int | None
    threshold_pace_seconds_per_km: float | None
    distance_m: float | None
    max_heart_rate: int | None


class FieldTestAnswer(TypedDict):
    test: str
    title: str
    metric: str
    status: str
    applied: bool
    current_vma_kmh: float | None
    current_threshold_heart_rate: int | None
    # Seulement quand le test a un résultat.
    result: NotRequired[FieldTestResultAnswer]
    changes: NotRequired[list[str]]


class TestSuggestionItem(TypedDict):
    test: str
    title: str
    date: str | None
    replaces_session_id: str | None
    why: str
    last_tested: str | None
    runs_done: int | None
    runs_needed: int | None


class TestSuggestionAnswer(TypedDict):
    suggestion: TestSuggestionItem | None
