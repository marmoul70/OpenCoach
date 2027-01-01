"""Réponses du renfo, de la bibliothèque et des routines : ce que l'écran reçoit, vérifié par le serveur.

Un champ absent ici n'est pas envoyé ; un champ manquant ou du mauvais type fait échouer les tests.
Les types de l'écran (``schema.ts``) en sont tirés.
"""

from datetime import date
from typing import TypedDict


class GuidedExercise(TypedDict):
    """Un exercice du mode guidé."""

    name: str
    sets: int
    reps: str
    how: str | None
    avoid: str | None
    breath: str | None


# --- Renfo ---


class GeneratedStrengthAnswer(TypedDict):
    title: str
    minutes: int
    zones: list[str]
    goal: str
    level: int
    spared_joints: list[str]
    equipment: list[str]
    warmup: list[GuidedExercise]
    exercises: list[GuidedExercise]


class AlternativesAnswer(TypedDict):
    alternatives: list[GuidedExercise]


class AddedStrength(TypedDict):
    """Séance ajoutée au Plan."""

    id: str
    date: str
    minutes: int


class OptionalStrengthItem(TypedDict):
    date: str
    title: str
    zones: list[str]
    minutes: int
    reason: str


class OptionalStrengthAnswer(TypedDict):
    suggestion: OptionalStrengthItem | None


class SavedStrengthAnswer(TypedDict):
    id: str
    name: str
    minutes: int
    last_done_on: str | None
    warmup: list[GuidedExercise]
    exercises: list[GuidedExercise]


class StrengthLogItem(TypedDict):
    done_on: str
    title: str
    count: int


class MyStrengthAnswer(TypedDict):
    sessions: list[SavedStrengthAnswer]
    history: list[StrengthLogItem]


class StrengthDoneAnswer(TypedDict):
    done_on: str
    session_id: str | None


class StrengthFeelingAnswer(TypedDict):
    feeling: str
    note: str


class StrengthHistoryItem(TypedDict):
    key: str
    date: str
    title: str
    kind: str
    session_id: str | None
    minutes: int | None
    exercises: list[GuidedExercise]
    warmup: list[GuidedExercise]


class StrengthActivity(TypedDict):
    """Sortie de la montre associée par l'athlète."""

    provider: str
    provider_activity_id: str
    name: str
    minutes: int | None
    average_heart_rate: int | None
    calories: float | None


class StrengthWeekItem(StrengthHistoryItem):
    status: str
    activity: StrengthActivity | None


class StrengthWeekCount(TypedDict):
    week_start: str
    count: int


class StrengthStats(TypedDict):
    month: int
    last_30_days: int
    last_done_on: str | None
    weeks: list[StrengthWeekCount]


class StrengthOverviewAnswer(TypedDict):
    history: list[StrengthHistoryItem]
    week: list[StrengthWeekItem]
    stats: StrengthStats


# --- Bibliothèque ---


class CatalogExerciseItem(TypedDict):
    name: str
    pattern: str
    muscles: dict[str, float]
    primary: list[str]
    level: int
    equipment: list[str]
    unilateral: bool
    impact: bool
    joints: list[str]
    easier: str | None
    harder: str | None
    dose: str
    tags: list[str]
    how: str | None
    avoid: str | None
    breath: str
    aliases: list[str]


class CatalogLabels(TypedDict):
    patterns: dict[str, str]
    muscles: dict[str, str]
    equipment: dict[str, str]
    joints: dict[str, str]
    tags: dict[str, str]
    levels: dict[str, str]


class ExerciseCatalogAnswer(TypedDict):
    exercises: list[CatalogExerciseItem]
    labels: CatalogLabels


class LibraryExerciseItem(TypedDict):
    name: str
    label: str
    how: str
    avoid: str


class LibrarySessionItem(TypedDict):
    name: str
    phases: list[str]
    example: str
    preferable: bool
    warmup: list[str]
    cooldown: list[str]
    start_note: str | None
    effort: str | None
    field_test: str | None
    exercises: list[LibraryExerciseItem]


class LibraryFamilyItem(TypedDict):
    key: str
    title: str
    description: str
    sessions: list[LibrarySessionItem]


class SessionLibraryAnswer(TypedDict):
    families: list[LibraryFamilyItem]


class SessionPreferencesAnswer(TypedDict):
    preferences: dict[str, str]


# --- Souplesse, gammes, proprioception, respiration, musculation et HIIT ---


class MobilityRoutineItem(TypedDict):
    key: str
    name: str
    focus: str
    minutes: int
    exercises: list[GuidedExercise]


class MobilitySuggestionItem(TypedDict):
    date: date
    routine: str
    reason: str


class MobilityDoneItem(TypedDict):
    date: date
    routine: str


class MobilityAnswer(TypedDict):
    change_seconds: int
    routines: list[MobilityRoutineItem]
    suggestions: list[MobilitySuggestionItem]
    done: list[MobilityDoneItem]


class DrillRoutineItem(MobilityRoutineItem):
    change_seconds: int


class DrillsAnswer(TypedDict):
    routines: list[DrillRoutineItem]


class BreathingItem(TypedDict):
    key: str
    name: str
    focus: str
    how: str
    inhale: int
    hold: int
    exhale: int
    hold_after: int
    minutes: int


class RunningTipItem(TypedDict):
    title: str
    text: str


class BreathingAnswer(TypedDict):
    exercises: list[BreathingItem]
    running_tips: list[RunningTipItem]


class GymSessionItem(TypedDict):
    key: str
    name: str
    focus: str
    equipment: str
    minutes: int
    warmup: list[GuidedExercise]
    exercises: list[GuidedExercise]


class GymAnswer(TypedDict):
    sessions: list[GymSessionItem]


class HiitSessionItem(TypedDict):
    key: str
    name: str
    format: str
    focus: str
    minutes: int
    rounds: int
    work_seconds: int
    rest_seconds: int
    round_rest_seconds: int
    warmup: list[GuidedExercise]
    exercises: list[GuidedExercise]


class HiitAnswer(TypedDict):
    sessions: list[HiitSessionItem]
