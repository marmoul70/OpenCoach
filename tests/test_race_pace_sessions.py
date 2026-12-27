"""Séances à l'allure objectif (semi, marathon sur route)."""

from dataclasses import replace
from datetime import date
from uuid import uuid4

from opencoach.coaching.generation.mapper import generated_session_to_training_session
from opencoach.coaching.generation.models import GeneratedTrainingSession
from opencoach.integrations.coros.workout_mapper import map_training_session_to_coros
from opencoach.integrations.intervals.workout_mapper import map_training_session_to_intervals
from opencoach.planning.sessions import race_pace
from opencoach.planning.sessions.generator_port import SessionGenerationRequest
from opencoach.planning.sessions.generators import DeterministicSessionGenerator
from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
from opencoach.planning.sessions.prescription.integrity import validate_training_session_prescription
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday
from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot
from opencoach.planning.weekly.training_envelope import TrainingPhase
from test_session_intensity_prescription import snapshot


def _generated(*, pace=None, distance=None, physiology=None, week=1, minutes=60):
    intent = SessionIntent(
        primary_stimulus=TrainingStimulus.RACE_SPECIFIC,
        secondary_stimuli=(),
        importance=SessionIntentImportance.IMPORTANT,
        specificity=SpecificityLevel.HIGH,
        substitution=SubstitutionPolicy.ALLOWED,
        preferred_modalities=(TrainingModality.RUNNING,),
        required_modalities=(TrainingModality.RUNNING,),
        duration_min_minutes=minutes,
        duration_max_minutes=minutes,
    )
    slot = WeeklySessionIntentSlot(
        slot_id="race-pace", day=Weekday.THURSDAY, intent=intent,
        fatigue_budget=FatigueBudget.HIGH, duration_available_minutes=minutes,
    )
    proposal = DeterministicSessionGenerator().generate_session(
        request=SessionGenerationRequest(
            phase=TrainingPhase.SPECIFIC, slot=slot, physiology=physiology, phase_week_index=week,
            race_pace_seconds_per_km=pace, race_distance_km=distance,
        )
    )
    return GeneratedTrainingSession(
        slot_id="race-pace", date=date(2027, 3, 4), day=Weekday.THURSDAY,
        phase=TrainingPhase.SPECIFIC, proposal=proposal, vma_kmh=15.0 if physiology else None,
    )


def test_course_sur_route_seulement() -> None:
    assert race_pace.applies(distance_km=21.1, elevation_gain_m=80, minutes=105)
    assert race_pace.applies(distance_km=42.2, elevation_gain_m=None, minutes=230)
    assert not race_pace.applies(distance_km=10, elevation_gain_m=20, minutes=45)
    assert not race_pace.applies(distance_km=21.1, elevation_gain_m=600, minutes=130)
    assert not race_pace.applies(distance_km=21.1, elevation_gain_m=80, minutes=None)
    assert not race_pace.applies(distance_km=60, elevation_gain_m=100, minutes=360)


def test_allure_et_blocs_qui_progressent() -> None:
    pace = race_pace.pace_seconds_per_km(distance_km=21.1, minutes=105)
    assert race_pace.readable_pace(pace) == "4:59 /km"
    first = race_pace.work_structure(distance_km=21.1, pace=pace, available_minutes=45, phase_week_index=1)
    last = race_pace.work_structure(distance_km=21.1, pace=pace, available_minutes=45, phase_week_index=4)
    assert first.planned_minutes < last.planned_minutes <= 45
    marathon = race_pace.work_structure(distance_km=42.2, pace=330, available_minutes=40, phase_week_index=3)
    assert marathon.planned_minutes <= 40 and marathon.intervals[0].repetitions >= 2


def test_seance_guidee_a_l_allure_du_jour_j() -> None:
    pace = race_pace.pace_seconds_per_km(distance_km=21.1, minutes=105)
    generated = _generated(pace=pace, distance=21.1, physiology=snapshot(vma=15.0))
    proposal = generated.proposal
    assert proposal.title == "Allure semi"
    assert proposal.work_structure.intervals and "4:59 /km" in proposal.work_structure.description
    vma = next(t for t in (proposal.intensity_prescription.primary_target, *proposal.intensity_prescription.secondary_targets)
               if t.pace_fastest_seconds_per_km)
    # À quelques secondes de l'allure visée.
    assert vma.pace_fastest_seconds_per_km < pace < vma.pace_slowest_seconds_per_km
    assert vma.pace_slowest_seconds_per_km - vma.pace_fastest_seconds_per_km <= 12

    session = generated_session_to_training_session(generated, planning_key="test:race-pace")
    validate_training_session_prescription(session)
    assert session.type == "race_specific"
    coros = map_training_session_to_coros(replace(session, id=uuid4()))
    assert coros.course["sections"]
    intervals = map_training_session_to_intervals(replace(session, id=uuid4()))
    assert "Pace" in intervals.description


def test_sans_vma_la_seance_reste_au_ressenti() -> None:
    generated = _generated(pace=300, distance=21.1)
    session = generated_session_to_training_session(generated, planning_key="test:race-pace")
    validate_training_session_prescription(session)
    assert generated.proposal.title == "Allure semi"


def test_sans_allure_l_ancienne_seance_specifique() -> None:
    generated = _generated()
    assert generated.proposal.title != "Allure semi"


def test_seance_specifique_trail_jamais_guidee_a_l_allure() -> None:
    from opencoach.coaching.session_brief import step_guide
    from opencoach.planning.sessions.watch_guidance import pace_guided

    trail = {"intensity": {"targets": [{"reference": "heart_rate", "minimum": 150, "maximum": 160}]}}
    road = {"intensity": {"targets": [{"reference": "vma_percent", "minimum": 78, "maximum": 81}]}}
    assert not pace_guided("race_specific", trail)
    assert pace_guided("race_specific", road)
    assert pace_guided("threshold", trail)
    assert step_guide("race_specific", "main", paced=pace_guided("race_specific", trail)) == "heart_rate"
