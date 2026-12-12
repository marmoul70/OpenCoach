"""Poids d'une séance dans la semaine : facile, qualité, longue, test…"""

from __future__ import annotations

from typing import Literal

from opencoach.models import TrainingSession
from opencoach.training import normalize_intensity

SessionLoadClass = Literal["rest", "easy", "strength", "quality", "long", "test", "other"]

# Séances qui demandent de la récupération avant et après.
MAJOR_CLASSES = {"quality", "long", "test"}


def classify_session_load(
    session: TrainingSession,
) -> SessionLoadClass:
    """Classe une séance selon son impact sur le placement."""

    session_type = (
        session.type
        .strip()
        .lower()
    )

    sport_type = (
        session.sport_type
        .strip()
        .lower()
    )

    if session_type == "rest":
        return "rest"

    if (
        session_type
        == "physiological_test"
    ):
        return "test"

    if session_type in {
        "long",
        "long_endurance",
    }:
        return "long"

    # Le type métier OpenCoach est prioritaire sur sport_type.
    #
    # Une séance adaptée peut conserver temporairement un sport_type
    # historique alors que son type a changé. Le moteur de placement
    # doit donc d'abord interpréter la prescription actuelle.
    if session_type.startswith(
        "strength"
    ):
        return "strength"

    if session_type in {
        "interval",
        "threshold",
        "vo2max",
        "speed_development",
        "tempo",
        "uphill_threshold",
        "uphill_strength",
        "uphill_strength_endurance",
        "downhill_specificity",
        "race_specific",
    }:
        return "quality"

    if session_type in {
        "easy",
        "recovery",
        "aerobic_easy",
        "trail",
        "supplementary",
    }:
        return "easy"

    intensity = (
        normalize_intensity(
            session.intensity
        )
    )

    if intensity in {
        "hard",
        "very_hard",
    }:
        return "quality"

    # Fallback seulement lorsqu'aucun type métier explicite
    # n'a permis de classifier la séance.
    if sport_type in {
        "strength",
        "strength_training",
        "weight_training",
    }:
        return "strength"

    if intensity in {
        "easy",
        "very_easy",
        "moderate",
    }:
        return "easy"

    return "other"
