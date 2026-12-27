"""Échange d'une séance planifiée contre une autre de la bibliothèque.

Le moteur déterministe régénère la même intention avec une autre
variante (autre forme de seuil, de VMA, de côte…), ou propose une
séance voisine de même exigence ou plus douce. Jamais une séance plus
dure : l'équilibre de la semaine reste celui choisi par le coach.

La séance choisie est marquée ``athlete_swap`` dans sa prescription :
une régénération de la semaine (check-in, refresh) la conserve.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from opencoach.coaching.generation.mapper import generated_session_to_training_session
from opencoach.coaching.generation.models import GeneratedTrainingSession
from opencoach.database.models.weekly_training_plan import WeeklyTrainingPlan
from opencoach.database.repositories.sql_training_session import SqlTrainingSessionRepository
from opencoach.models import TrainingSession
from opencoach.planning.course_terrain import CourseTerrain
from opencoach.planning.sessions.athlete_swap import MOVE_MARKER, SWAP_MARKER
from opencoach.planning.sessions.variant_preferences import VariantPreferences
from opencoach.services.session_preferences import planned_work_seconds
from opencoach.planning.physiology.snapshot import PhysiologicalCalibrationSnapshot
from opencoach.planning.sessions.duration.warmup import minimum_session_minutes
from opencoach.planning.sessions.generator_port import SessionGenerationRequest
from opencoach.planning.sessions.generators import DeterministicSessionGenerator
from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
from opencoach.planning.sessions.prescription.integrity import (
    validate_training_session_prescription,
)
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday
from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot
from opencoach.planning.weekly.training_envelope import TrainingPhase

_S = TrainingStimulus

# Séances voisines proposées à la place (même exigence ou plus douce).
_NEIGHBOURS: dict[TrainingStimulus, tuple[TrainingStimulus, ...]] = {
    _S.THRESHOLD: (_S.UPHILL_THRESHOLD, _S.AEROBIC_ENDURANCE, _S.AEROBIC_EASY),
    _S.VO2MAX: (_S.UPHILL_STRENGTH, _S.THRESHOLD, _S.AEROBIC_EASY),
    _S.SPEED_DEVELOPMENT: (_S.VO2MAX, _S.AEROBIC_EASY),
    _S.UPHILL_THRESHOLD: (_S.THRESHOLD, _S.AEROBIC_EASY),
    _S.UPHILL_STRENGTH: (_S.UPHILL_STRENGTH_ENDURANCE, _S.AEROBIC_EASY),
    _S.UPHILL_STRENGTH_ENDURANCE: (_S.UPHILL_STRENGTH, _S.AEROBIC_EASY),
    _S.DOWNHILL_SPECIFICITY: (_S.UPHILL_THRESHOLD, _S.AEROBIC_EASY),
    _S.AEROBIC_ENDURANCE: (_S.AEROBIC_EASY,),
    _S.AEROBIC_EASY: (_S.RECOVERY,),
    _S.LONG_ENDURANCE: (),
    _S.STRENGTH_LOWER_BODY: (_S.STRENGTH_CORE,),
    _S.STRENGTH_CORE: (_S.STRENGTH_LOWER_BODY,),
}

_MODALITIES = {
    "Run": TrainingModality.RUNNING,
    "TrailRun": TrainingModality.TRAIL_RUNNING,
    "Strength": TrainingModality.STRENGTH,
}
_STRENGTH = frozenset({_S.STRENGTH_LOWER_BODY, _S.STRENGTH_CORE})
_WEEKDAYS = tuple(Weekday)
_MAX_SAME_STIMULUS = 3
# Séances sans variante : seules les séances voisines sont proposées.
_WITHOUT_VARIANTS = frozenset({_S.AEROBIC_EASY, _S.RECOVERY})
_MAX_OPTIONS = 5


class SessionSwapError(ValueError):
    """Échange impossible (séance passée, réalisée, inconnue…)."""


@dataclass(frozen=True, slots=True)
class SwapOption:
    key: str
    kind: str  # "variant" (même séance, autre forme) ou "neighbour"
    session: TrainingSession


@dataclass(slots=True)
class SessionSwapService:
    db: Session
    athlete_profile_id: UUID
    physiology_provider: Callable[[date], PhysiologicalCalibrationSnapshot | None]
    course_terrain_provider: Callable[[date], CourseTerrain | None] = lambda _day: None
    today: Callable[[], date] = date.today
    preferences_provider: Callable[[], VariantPreferences | None] = lambda: None

    def options(self, session_id: UUID) -> list[SwapOption]:
        session = self._swappable(session_id)
        # Marche-course : un footing continu à la place serait trop dur pour un débutant.
        from opencoach.planning.sessions.run_walk import is_run_walk

        if is_run_walk(session.prescription):
            return []
        stimulus = _stimulus_of(session)
        phase, week_index = self._phase_of(session)
        physiology = self.physiology_provider(session.date)
        terrain = self.course_terrain_provider(session.date)
        seen = {(session.type, main_summary(session))}
        options: list[SwapOption] = []

        def add(kind: str, target: TrainingStimulus, index: int) -> bool:
            candidate = self._generate(session, target, phase, index, physiology, terrain)
            signature = (candidate.type, main_summary(candidate)) if candidate else None
            if candidate is None or signature in seen:
                return False
            seen.add(signature)
            options.append(SwapOption(key=f"{target.value}:{index}", kind=kind, session=candidate))
            return True

        same = 0 if stimulus not in _WITHOUT_VARIANTS else _MAX_SAME_STIMULUS
        for shift in range(1, 7):
            if same >= _MAX_SAME_STIMULUS:
                break
            same += add("variant", stimulus, week_index + shift)
        for neighbour in _NEIGHBOURS.get(stimulus, ()):
            if (neighbour in _STRENGTH) != (stimulus in _STRENGTH):
                continue
            add("neighbour", neighbour, week_index)
        return options[:_MAX_OPTIONS]

    def apply(self, session_id: UUID, key: str) -> TrainingSession:
        chosen = next((option for option in self.options(session_id) if option.key == key), None)
        if chosen is None:
            raise SessionSwapError("Cette séance n'est plus proposée : recharge les options.")
        session = self._swappable(session_id)
        original_type = (session.prescription or {}).get(SWAP_MARKER, {}).get("original_type", session.type)
        candidate = chosen.session
        # Séance déjà déplacée par l'athlète : sa date reste un choix.
        moved = {
            MOVE_MARKER: value
            for value in [(session.prescription or {}).get(MOVE_MARKER)]
            if value is not None
        }
        for field in (
            "type", "sport_type", "title", "description", "duration_minutes", "distance_km",
            "elevation_gain_m", "intensity", "heart_rate_zone",
        ):
            setattr(session, field, getattr(candidate, field))
        session.prescription = {
            **(candidate.prescription or {}),
            **moved,
            SWAP_MARKER: {
                "original_type": original_type,
                "key": key,
                "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            },
        }
        saved = self._repository().save_session(self.athlete_profile_id, session)
        self.db.commit()
        return saved

    # -- interne -----------------------------------------------------------

    def _swappable(self, session_id: UUID) -> TrainingSession:
        session = self._repository().get_session(self.athlete_profile_id, session_id)
        if session is None:
            raise LookupError("Séance introuvable.")
        if session.status != "planned" or session.activity_id is not None:
            raise SessionSwapError("Seule une séance encore à faire peut être échangée.")
        if session.date < self.today():
            raise SessionSwapError("Cette séance est passée.")
        if _stimulus_of(session) is None:
            raise SessionSwapError("Cette séance n'a pas d'équivalent dans la bibliothèque.")
        return session

    def _repository(self) -> SqlTrainingSessionRepository:
        return SqlTrainingSessionRepository(self.db)

    def _phase_of(self, session: TrainingSession) -> tuple[TrainingPhase, int]:
        plan = self.db.scalar(
            select(WeeklyTrainingPlan).where(
                WeeklyTrainingPlan.athlete_profile_id == self.athlete_profile_id,
                WeeklyTrainingPlan.week_start <= session.date,
                WeeklyTrainingPlan.week_end >= session.date,
            )
        )
        if plan is None:
            return TrainingPhase.BASE, 1
        try:
            return TrainingPhase(plan.phase), max(1, plan.phase_week_index or 1)
        except ValueError:
            return TrainingPhase.BASE, 1

    def _generate(
        self,
        session: TrainingSession,
        stimulus: TrainingStimulus,
        phase: TrainingPhase,
        week_index: int,
        physiology: PhysiologicalCalibrationSnapshot | None,
        terrain: CourseTerrain | None,
    ) -> TrainingSession | None:
        modality = (
            TrainingModality.STRENGTH
            if stimulus in _STRENGTH
            else _MODALITIES.get(session.sport_type, TrainingModality.RUNNING)
        )
        if modality is TrainingModality.STRENGTH and stimulus not in _STRENGTH:
            modality = TrainingModality.RUNNING
        day = _WEEKDAYS[session.date.weekday()]
        try:
            importance = SessionIntentImportance(session.planning_importance or "support")
        except ValueError:
            importance = SessionIntentImportance.SUPPORT
        # Échauffement et retour au calme complets, même si la séance s'allonge.
        duration = max(10, session.duration_minutes, minimum_session_minutes(stimulus))
        slot = WeeklySessionIntentSlot(
            slot_id=f"swap-{stimulus.value}",
            day=day,
            intent=SessionIntent(
                primary_stimulus=stimulus,
                secondary_stimuli=(),
                importance=importance,
                specificity=SpecificityLevel.MODERATE,
                substitution=SubstitutionPolicy.ALLOWED,
                preferred_modalities=(modality,),
                required_modalities=(),
                duration_min_minutes=duration,
                duration_max_minutes=duration,
            ),
            fatigue_budget=FatigueBudget.HIGH if importance is SessionIntentImportance.KEY else FatigueBudget.MODERATE,
        )
        try:
            loaded = self.preferences_provider()
            preferences = loaded if loaded is not None else VariantPreferences()
            proposal = DeterministicSessionGenerator().generate_session(
                request=SessionGenerationRequest(
                    phase=phase,
                    slot=slot,
                    planned_duration_minutes=duration,
                    phase_week_index=week_index,
                    physiology=physiology,
                    course_terrain=terrain,
                    variant_preferences=replace(
                        preferences,
                        week_formats=planned_work_seconds(
                            self.db,
                            self.athlete_profile_id,
                            session.date,
                            exclude_id=session.id,
                        ),
                    ),
                )
            )
            mapped = generated_session_to_training_session(
                GeneratedTrainingSession(
                    slot_id=slot.slot_id,
                    date=session.date,
                    day=day,
                    phase=phase,
                    proposal=proposal,
                    planning_importance=importance.value,
                    vma_kmh=_usable_vma(physiology),
                    long_run_speed_kmh=preferences.long_run_speed_kmh,
                ),
                planning_key=session.planning_key or "swap",
            )
            validate_training_session_prescription(mapped)
        except Exception:  # noqa: BLE001 - une variante impossible n'est simplement pas proposée
            return None
        return mapped


def _stimulus_of(session: TrainingSession) -> TrainingStimulus | None:
    try:
        stimulus = TrainingStimulus(session.type)
    except ValueError:
        return None
    return stimulus if stimulus in _NEIGHBOURS else None


def _usable_vma(physiology: PhysiologicalCalibrationSnapshot | None) -> float | None:
    if physiology is None or not physiology.vma.usable or not physiology.vma.value:
        return None
    return physiology.vma.value if physiology.vma.value > 0 else None


def main_summary(session: TrainingSession) -> str:
    """Corps de la séance (blocs principaux), ce qui distingue deux variantes."""

    blocks = (session.prescription or {}).get("blocks") or []
    parts = [
        block.get("description", "")
        for block in blocks
        if isinstance(block, dict) and block.get("phase") == "main"
    ]
    text = " ".join(part for part in parts if part) or session.description
    return text.split("Structure :", 1)[-1].strip()
