"""Port de génération d'une séance concrète OpenCoach.

Ce module définit le contrat utilisé pour transformer une intention
de séance déjà planifiée en séance concrète.

Le moteur Python reste responsable :
- de l'intention ;
- du jour ;
- des contraintes de durée ;
- des modalités ;
- des stimuli ;
- de la trajectoire ;
- des données physiologiques utilisables.

Une implémentation du SessionGeneratorPort (le générateur
déterministe en production) transforme ce cadre en SessionProposal
concrète.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from opencoach.planning.physiology.snapshot import (
    PhysiologicalCalibrationSnapshot,
)
from opencoach.planning.sessions.proposal import (
    SessionProposal,
)
from opencoach.planning.course_terrain import CourseTerrain
from opencoach.planning.sessions.variant_preferences import VariantPreferences
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
)


@dataclass(frozen=True, slots=True)
class SessionGenerationRequest:
    """Contexte nécessaire à la génération d'une séance."""

    phase: TrainingPhase

    slot: WeeklySessionIntentSlot

    target_load: float | None = None

    planned_duration_minutes: int | None = None

    phase_week_index: int = 1

    physiology: (
        PhysiologicalCalibrationSnapshot
        | None
    ) = None

    athlete_context: str | None = None

    additional_context: tuple[
        str,
        ...,
    ] = ()

    # Dénivelé positif conseillé (sortie longue de préparation trail).
    target_elevation_gain_m: float | None = None

    # Relief de la course visée (côte, descente, sortie longue).
    course_terrain: CourseTerrain | None = None

    # Sortie longue « pic » avant la course : répétition générale.
    long_run_rehearsal: bool = False

    # Séances favorites / à éviter choisies dans la bibliothèque.
    variant_preferences: VariantPreferences | None = None

    # Objectif « Partir de zéro » : semaine du bloc marche-course (1 à 8).
    run_walk_week: int | None = None

    # Course sur route préparée (semi, marathon) : allure du jour J.
    race_pace_seconds_per_km: float | None = None
    race_distance_km: float | None = None

    def __post_init__(
        self,
    ) -> None:
        if self.phase_week_index < 1:
            raise ValueError(
                "L'indice de semaine dans la phase "
                "doit être supérieur ou égal à 1."
            )

        if (
            self.target_load is not None
            and self.target_load < 0
        ):
            raise ValueError(
                "La charge cible ne peut pas être négative."
            )

        if (
            self.planned_duration_minutes is not None
            and self.planned_duration_minutes <= 0
        ):
            raise ValueError(
                "La durée planifiée doit être "
                "strictement positive."
            )

        if (
            self.athlete_context is not None
            and not self.athlete_context.strip()
        ):
            raise ValueError(
                "Le contexte athlète ne peut pas être vide."
            )


@runtime_checkable
class SessionGeneratorPort(Protocol):
    """Interface d'un générateur de séance OpenCoach."""

    def generate_session(
        self,
        *,
        request: SessionGenerationRequest,
    ) -> SessionProposal:
        """Génère une proposition concrète de séance."""
        ...