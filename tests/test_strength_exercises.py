from opencoach.planning.sessions.prescription.strength import (
    build_strength_exercises,
    describe_strength_exercises,
    parse_strength_exercises,
    strength_minutes,
)
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase


def _names(exercises):
    return [exercise.name for exercise in exercises]


def test_exercises_follow_the_phase() -> None:
    base = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        phase=TrainingPhase.BASE,
        available_minutes=40,
    )
    specific = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        phase=TrainingPhase.SPECIFIC,
        available_minutes=40,
    )
    assert "Squat gobelet" in _names(base)
    assert "Descente de marche excentrique (step-down)" in _names(specific)
    assert len(base) == 5


def test_short_session_keeps_a_doable_minimum() -> None:
    exercises = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_CORE,
        phase=TrainingPhase.BUILD,
        available_minutes=8,
    )
    assert len(exercises) == 2
    assert all(exercise.sets == 2 for exercise in exercises)


def test_session_fits_in_its_time() -> None:
    # 20 min : plus jamais 5 exercices à 3 ou 4 séries (40 min en vrai).
    for stimulus in (TrainingStimulus.STRENGTH_LOWER_BODY, TrainingStimulus.STRENGTH_CORE):
        for phase in TrainingPhase:
            for minutes in (15, 20, 30, 35, 45):
                for week in range(1, 6):
                    exercises = build_strength_exercises(
                        stimulus=stimulus, phase=phase, available_minutes=minutes, phase_week_index=week
                    )
                    assert len(exercises) >= 2
                    assert strength_minutes(exercises) <= minutes


def test_rotation_and_progression_by_week() -> None:
    week_one = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        phase=TrainingPhase.BASE,
        available_minutes=50,
        phase_week_index=1,
    )
    week_three = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        phase=TrainingPhase.BASE,
        available_minutes=50,
        phase_week_index=3,
    )
    assert _names(week_one)[0] != _names(week_three)[0]
    assert all(exercise.sets == 4 for exercise in week_three)


def test_taper_uses_light_maintenance() -> None:
    exercises = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        phase=TrainingPhase.TAPER,
        available_minutes=20,
        phase_week_index=4,
    )
    assert all(exercise.sets == 2 for exercise in exercises)


def test_description_lists_sets_and_reps() -> None:
    exercises = build_strength_exercises(
        stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
        phase=TrainingPhase.SPECIFIC,
        available_minutes=30,
    )
    description = describe_strength_exercises(
        exercises,
        phase=TrainingPhase.SPECIFIC,
    )
    assert description.startswith("Exercices : 1) ")
    assert "3 × " in description
    assert "réceptions souples" in description


def test_exercises_read_back_from_the_stored_description() -> None:
    for stimulus in (TrainingStimulus.STRENGTH_LOWER_BODY, TrainingStimulus.STRENGTH_CORE):
        for phase in TrainingPhase:
            for week in range(1, 8):
                exercises = build_strength_exercises(
                    stimulus=stimulus, phase=phase, available_minutes=30, phase_week_index=week
                )
                described = describe_strength_exercises(exercises, phase=phase)
                assert parse_strength_exercises(described) == exercises

    assert parse_strength_exercises("Bloc de renforcement contrôlé pendant 20 min.") == ()
