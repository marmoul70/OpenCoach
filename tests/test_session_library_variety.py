"""Bibliothèque de séances : seuil 1, week-end choc, variantes, renforcement."""

from datetime import date, timedelta

from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
from opencoach.planning.sessions.prescription.intervals import build_work_structure
from opencoach.planning.sessions.prescription.strength import (
    CORE_SESSION_TITLES,
    build_strength_exercises,
    core_session_focus,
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
from opencoach.planning.weekly.variety_rotation import (
    apply_sv1_rotation,
    apply_weekend_shock,
    is_long_trail,
)

ODD_WEEK = date(2026, 12, 14)  # semaine ISO 51
EVEN_WEEK = date(2026, 12, 7)  # semaine ISO 50


def _slot(day, stimulus, maximum=None):
    return WeeklySessionIntentSlot(
        slot_id=f"{day.value}-{stimulus.value}",
        day=day,
        intent=SessionIntent(
            primary_stimulus=stimulus,
            secondary_stimuli=(),
            importance=SessionIntentImportance.KEY,
            specificity=SpecificityLevel.MODERATE,
            substitution=SubstitutionPolicy.ALLOWED,
            preferred_modalities=(TrainingModality.RUNNING,),
            required_modalities=(),
            duration_min_minutes=40,
            duration_max_minutes=maximum,
        ),
        fatigue_budget=FatigueBudget.HIGH,
    )


WEEK = (
    _slot(Weekday.TUESDAY, TrainingStimulus.THRESHOLD),
    _slot(Weekday.WEDNESDAY, TrainingStimulus.AEROBIC_EASY, 60),
    _slot(Weekday.THURSDAY, TrainingStimulus.AEROBIC_EASY, 60),
    _slot(Weekday.SATURDAY, TrainingStimulus.LONG_ENDURANCE, 180),
    _slot(Weekday.SUNDAY, TrainingStimulus.AEROBIC_EASY, 90),
)


def _stimuli(slots):
    return [slot.intent.primary_stimulus for slot in slots]


def test_sv1_replaces_one_easy_run_away_from_key_sessions_every_other_week():
    result = apply_sv1_rotation(week_start=ODD_WEEK, phase=TrainingPhase.BUILD, slots=WEEK, light_week=False)
    assert _stimuli(result.slots).count(TrainingStimulus.AEROBIC_ENDURANCE) == 1
    # Jeudi : à 2 jours du seuil (mardi) et de la sortie longue (samedi).
    assert result.slots[2].intent.primary_stimulus is TrainingStimulus.AEROBIC_ENDURANCE
    assert TrainingStimulus.AEROBIC_EASY in _stimuli(result.slots)

    for kwargs in (
        {"week_start": EVEN_WEEK, "phase": TrainingPhase.BUILD, "light_week": False},
        {"week_start": ODD_WEEK, "phase": TrainingPhase.TAPER, "light_week": False},
        {"week_start": ODD_WEEK, "phase": TrainingPhase.BUILD, "light_week": True},
    ):
        assert apply_sv1_rotation(slots=WEEK, **kwargs).slots == WEEK


def test_weekend_shock_two_and_four_weeks_before_peak_for_long_trails():
    assert is_long_trail(distance_km=45, elevation_gain_m=1800)
    assert is_long_trail(distance_km=30, elevation_gain_m=2200)
    assert not is_long_trail(distance_km=25, elevation_gain_m=1200)

    peak = ODD_WEEK + timedelta(days=14)
    result = apply_weekend_shock(
        week_start=ODD_WEEK, peak_week_start=peak, phase=TrainingPhase.SPECIFIC,
        slots=WEEK, long_run_minutes=180, light_week=False,
    )
    saturday, sunday = result.slots[3], result.slots[4]
    assert (saturday.weekend_shock_day, sunday.weekend_shock_day) == (1, 2)
    assert sunday.intent.primary_stimulus is TrainingStimulus.LONG_ENDURANCE
    assert sunday.intent.duration_max_minutes == 90
    assert result.notes

    other_week = apply_weekend_shock(
        week_start=ODD_WEEK, peak_week_start=ODD_WEEK + timedelta(days=7), phase=TrainingPhase.SPECIFIC,
        slots=WEEK, long_run_minutes=180, light_week=False,
    )
    assert other_week.slots == WEEK


def test_new_interval_variants_rotate_week_to_week():
    def description(stimulus, phase, week):
        return build_work_structure(
            stimulus=stimulus, phase=phase, available_minutes=45, phase_week_index=week,
        ).description

    sv1 = {description(TrainingStimulus.AEROBIC_ENDURANCE, TrainingPhase.BUILD, week) for week in range(1, 5)}
    assert len(sv1) >= 3 and all(text.startswith("Seuil 1") for text in sv1)
    for stimulus in (TrainingStimulus.UPHILL_THRESHOLD, TrainingStimulus.UPHILL_STRENGTH, TrainingStimulus.DOWNHILL_SPECIFICITY):
        forms = {description(stimulus, TrainingPhase.BUILD, week) for week in range(1, 5)}
        assert len(forms) >= 3, stimulus
    vo2 = {description(TrainingStimulus.VO2MAX, TrainingPhase.BUILD, week) for week in range(1, 8)}
    assert len(vo2) == 7


def test_core_session_alternates_core_upper_and_full_body():
    focuses = [core_session_focus(TrainingPhase.BUILD, week) for week in (1, 2, 3, 4)]
    assert focuses == ["core", "upper", "full", "core"]
    assert core_session_focus(TrainingPhase.TAPER, 2) == "core"
    upper = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_CORE, phase=TrainingPhase.BUILD, available_minutes=20, phase_week_index=2,
    )
    assert any("Rowing" in exercise.name or "Pompes" in exercise.name for exercise in upper)
    assert CORE_SESSION_TITLES["upper"] == "Renforcement haut du corps (bras, dos)"
