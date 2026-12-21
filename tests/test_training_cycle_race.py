"""Semaine allégée et course proche : la course sert de décharge."""

from datetime import date

from opencoach.coaching.training_cycle import loading_weeks_before_race

MONDAY = date(2027, 1, 18)


def test_no_planned_light_week_when_a_race_comes_within_three_weeks() -> None:
    # Course le samedi de la semaine d'après la suivante (J+19).
    assert loading_weeks_before_race(3, MONDAY, (date(2027, 2, 6),)) == 0
    # Semaine d'avant-course et semaine de course.
    assert loading_weeks_before_race(4, date(2027, 1, 25), (date(2027, 2, 6),)) == 0
    assert loading_weeks_before_race(5, date(2027, 2, 1), (date(2027, 2, 6),)) == 0


def test_cycle_unchanged_when_the_race_is_far_or_past() -> None:
    assert loading_weeks_before_race(3, MONDAY, (date(2027, 2, 8),)) == 3
    assert loading_weeks_before_race(3, MONDAY, (date(2027, 1, 10),)) == 3
    assert loading_weeks_before_race(2, MONDAY, ()) == 2


def test_maintenance_trajectory_unloads_with_the_race_not_before() -> None:
    from opencoach.planning.trajectory.general_development import (
        build_general_development_trajectory,
    )

    start = date(2026, 12, 28)
    weeks = build_general_development_trajectory(
        planning_date=start,
        baseline_load=500.0,
        baseline_duration_minutes=300.0,
        loading_weeks_since_recovery=1,
        race_dates=(date(2027, 2, 6),),
    ).weeks
    types = {week.week_start: week.week_type.value for week in weeks}

    # Sans la course, la semaine allégée tomberait le 18 janvier.
    assert types[date(2027, 1, 18)] == "loading"
    assert types[date(2027, 1, 25)] == "loading"
    # Semaine qui suit la course : récupération.
    assert types[date(2027, 2, 8)] == "recovery"


def test_race_trajectory_skips_planned_light_week_before_a_training_race() -> None:
    from opencoach.planning.trajectory.multi_week_builder import (
        build_multi_week_trajectory,
    )

    kwargs = dict(
        planning_date=date(2027, 1, 4),
        target_race_date=date(2027, 5, 7),
        baseline_load=500.0,
        baseline_duration_minutes=300.0,
        loading_weeks_since_recovery=2,
    )
    plain = build_multi_week_trajectory(**kwargs).weeks
    with_race = build_multi_week_trajectory(**kwargs, race_dates=(date(2027, 1, 30),)).weeks

    def light_weeks(weeks, until):
        return [w.week_start for w in weeks if w.week_start <= until and w.week_type.value == "recovery"]

    assert light_weeks(plain, date(2027, 1, 25))
    # Course le 30 janvier : pas de semaine allégée planifiée dans les trois semaines avant.
    assert not [d for d in light_weeks(with_race, date(2027, 1, 25)) if d >= date(2027, 1, 10)]


def test_primary_block_alternates_intensity_and_volume_weeks() -> None:
    """Dernier bloc avant l'objectif : deux séances dures = sortie longue
    un peu plus courte ; une seule = sortie longue complète."""

    from dataclasses import dataclass, field
    from datetime import date

    from opencoach.planning.readiness.race_readiness import RaceReadinessGoal
    from opencoach.planning.sessions.intent import SessionIntent, SessionIntentImportance
    from opencoach.planning.stimulus.training import (
        SpecificityLevel,
        SubstitutionPolicy,
        TrainingModality,
        TrainingStimulus,
    )
    from opencoach.planning.trajectory.multi_week import TrajectoryWeekType
    from opencoach.planning.trajectory.service import _alternate_specific_weeks
    from opencoach.planning.weekly.schedule_types import FatigueBudget, Weekday
    from opencoach.planning.weekly.session_intent_slot import WeeklySessionIntentSlot
    from opencoach.planning.weekly.training_envelope import TrainingPhase

    def slot(day, stimulus, minimum=40):
        return WeeklySessionIntentSlot(
            slot_id=f"{day.value}-{stimulus.value}", day=day,
            intent=SessionIntent(
                primary_stimulus=stimulus, secondary_stimuli=(),
                importance=SessionIntentImportance.KEY, specificity=SpecificityLevel.MODERATE,
                substitution=SubstitutionPolicy.ALLOWED, preferred_modalities=(TrainingModality.RUNNING,),
                required_modalities=(), duration_min_minutes=minimum, duration_max_minutes=None,
            ),
            fatigue_budget=FatigueBudget.HIGH,
        )

    @dataclass(frozen=True)
    class Envelope:
        week_start: date
        session_slots: tuple
        phase: TrainingPhase = TrainingPhase.SPECIFIC
        week_type: TrajectoryWeekType = TrajectoryWeekType.LOADING
        long_run_rehearsal: bool = False
        long_endurance_reference_minutes: float | None = 160.0
        long_run_elevation_gain_m: float | None = 500.0
        notes: tuple = field(default_factory=tuple)

    @dataclass(frozen=True)
    class Coaching:
        envelope: Envelope

    @dataclass(frozen=True)
    class Input:
        race_readiness_goals: tuple

    goal = RaceReadinessGoal(
        race_id="a", name="Objectif", race_date=date(2027, 5, 7),
        distance_km=46.0, elevation_gain_m=1500.0, primary=True,
    )
    long_run = slot(Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE, minimum=160)
    intense = Coaching(Envelope(date(2027, 4, 5), (
        slot(Weekday.TUESDAY, TrainingStimulus.VO2MAX),
        slot(Weekday.THURSDAY, TrainingStimulus.UPHILL_THRESHOLD),
        long_run,
    )))
    result = _alternate_specific_weeks(intense, input_data=Input((goal,)))
    assert result.envelope.long_endurance_reference_minutes == 140.0
    assert result.envelope.session_slots[-1].intent.duration_max_minutes == 140
    assert "intensité" in result.envelope.notes[-1]

    volume = Coaching(Envelope(date(2027, 4, 12), (
        slot(Weekday.TUESDAY, TrainingStimulus.AEROBIC_ENDURANCE),
        slot(Weekday.THURSDAY, TrainingStimulus.UPHILL_THRESHOLD),
        long_run,
    )))
    result = _alternate_specific_weeks(volume, input_data=Input((goal,)))
    assert result.envelope.long_endurance_reference_minutes == 160.0
    assert "volume" in result.envelope.notes[-1]

    peak = Coaching(Envelope(date(2027, 4, 5), intense.envelope.session_slots, long_run_rehearsal=True))
    assert _alternate_specific_weeks(peak, input_data=Input((goal,))) is peak
