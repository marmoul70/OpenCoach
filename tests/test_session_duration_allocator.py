"""Tests de l'allocation déterministe des durées hebdomadaires."""


import pytest

from opencoach.planning.sessions.duration.allocator import (
    allocate_session_durations,
)
from opencoach.planning.sessions.intent import (
    SessionIntent,
    SessionIntentImportance,
)
from opencoach.planning.stimulus.training import (
    SpecificityLevel,
    SubstitutionPolicy,
    TrainingModality,
    TrainingStimulus,
)
from opencoach.planning.weekly.session_intent_slot import (
    WeeklySessionIntentSlot,
)
from opencoach.planning.weekly.schedule_types import (
    FatigueBudget,
    Weekday,
)


def create_intent(
    *,
    stimulus=TrainingStimulus.AEROBIC_EASY,
    importance=SessionIntentImportance.SUPPORT,
    minimum=30,
    maximum=120,
):
    return SessionIntent(
        primary_stimulus=stimulus,
        secondary_stimuli=(),
        importance=importance,
        specificity=SpecificityLevel.LOW,
        substitution=SubstitutionPolicy.ALLOWED,
        preferred_modalities=(
            TrainingModality.RUNNING,
        ),
        required_modalities=(),
        duration_min_minutes=minimum,
        duration_max_minutes=maximum,
    )


def create_slot(
    *,
    slot_id,
    day,
    intent,
    available=None,
):
    return WeeklySessionIntentSlot(
        slot_id=slot_id,
        day=day,
        intent=intent,
        duration_available_minutes=available,
        fatigue_budget=FatigueBudget.MODERATE,
    )


def test_allocator_preserves_four_session_frequency():
    slots = tuple(
        create_slot(
            slot_id=f"session-{index}",
            day=day,
            intent=create_intent(),
        )
        for index, day in enumerate(
            (
                Weekday.MONDAY,
                Weekday.WEDNESDAY,
                Weekday.FRIDAY,
                Weekday.SUNDAY,
            ),
            start=1,
        )
    )

    result = allocate_session_durations(
        slots=slots,
        target_load=150.0,
    )

    assert len(result) == 4


def test_allocator_respects_intent_bounds():
    slot = create_slot(
        slot_id="session-1",
        day=Weekday.MONDAY,
        intent=create_intent(
            minimum=30,
            maximum=90,
        ),
    )

    result = allocate_session_durations(
        slots=(slot,),
        target_load=150.0,
    )

    assert 30 <= result[0].duration_minutes <= 90


def test_allocator_respects_day_capacity():
    slot = create_slot(
        slot_id="session-1",
        day=Weekday.MONDAY,
        intent=create_intent(
            minimum=30,
            maximum=120,
        ),
        available=50,
    )

    result = allocate_session_durations(
        slots=(slot,),
        target_load=150.0,
    )

    assert result[0].duration_minutes <= 50


def test_key_session_receives_more_time_than_support_session():
    support = create_slot(
        slot_id="support",
        day=Weekday.MONDAY,
        intent=create_intent(
            importance=SessionIntentImportance.SUPPORT,
        ),
    )

    key = create_slot(
        slot_id="key",
        day=Weekday.SUNDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.LONG_ENDURANCE,
            importance=SessionIntentImportance.KEY,
        ),
    )

    result = allocate_session_durations(
        slots=(support, key),
        target_load=180.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert durations["key"] > durations["support"]


def test_long_endurance_receives_more_time_than_easy_support():
    easy = create_slot(
        slot_id="easy",
        day=Weekday.MONDAY,
        intent=create_intent(),
    )

    long_run = create_slot(
        slot_id="long",
        day=Weekday.SUNDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.LONG_ENDURANCE,
            importance=SessionIntentImportance.KEY,
        ),
    )

    result = allocate_session_durations(
        slots=(easy, long_run),
        target_load=180.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert durations["long"] > durations["easy"]


def test_higher_target_load_increases_allocated_volume():
    slots = (
        create_slot(
            slot_id="easy",
            day=Weekday.MONDAY,
            intent=create_intent(),
        ),
        create_slot(
            slot_id="long",
            day=Weekday.SUNDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.LONG_ENDURANCE,
                importance=SessionIntentImportance.KEY,
            ),
        ),
    )

    low = allocate_session_durations(
        slots=slots,
        target_load=100.0,
    )

    high = allocate_session_durations(
        slots=slots,
        target_load=200.0,
    )

    assert sum(
        item.duration_minutes
        for item in high
    ) > sum(
        item.duration_minutes
        for item in low
    )


def test_reference_weekly_duration_controls_total_volume() -> None:
    """Le volume historique pilote le budget de durée hebdomadaire."""

    slots = (
        create_slot(
            slot_id="session-1",
            day=Weekday.MONDAY,
            intent=create_intent(),
        ),
        create_slot(
            slot_id="session-2",
            day=Weekday.WEDNESDAY,
            intent=create_intent(),
        ),
        create_slot(
            slot_id="session-3",
            day=Weekday.FRIDAY,
            intent=create_intent(),
        ),
        create_slot(
            slot_id="session-4",
            day=Weekday.SUNDAY,
            intent=create_intent(),
        ),
    )

    short_week = allocate_session_durations(
        slots=slots,
        target_load=150.0,
        reference_weekly_duration_minutes=180.0,
    )

    long_week = allocate_session_durations(
        slots=slots,
        target_load=150.0,
        reference_weekly_duration_minutes=360.0,
    )

    assert sum(
        item.duration_minutes
        for item in long_week
    ) > sum(
        item.duration_minutes
        for item in short_week
    )


def test_reference_weekly_duration_must_be_positive() -> None:
    """Une référence temporelle invalide est refusée."""

    slots = (
        create_slot(
            slot_id="session-1",
            day=Weekday.MONDAY,
            intent=create_intent(),
        ),
    )

    with pytest.raises(
        ValueError,
        match="durée hebdomadaire",
    ):
        allocate_session_durations(
            slots=slots,
            target_load=150.0,
            reference_weekly_duration_minutes=0.0,
        )

def test_long_endurance_reference_reserves_long_run_before_distribution() -> None:
    """La baseline longue est prioritaire dans le budget hebdomadaire."""

    slots = (
        create_slot(
            slot_id="long",
            day=Weekday.MONDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.LONG_ENDURANCE,
                importance=SessionIntentImportance.KEY,
                minimum=60,
                maximum=240,
            ),
        ),
        create_slot(
            slot_id="quality",
            day=Weekday.WEDNESDAY,
            intent=create_intent(
                importance=SessionIntentImportance.IMPORTANT,
                minimum=30,
                maximum=90,
            ),
        ),
        create_slot(
            slot_id="easy",
            day=Weekday.FRIDAY,
            intent=create_intent(
                minimum=30,
                maximum=90,
            ),
        ),
        create_slot(
            slot_id="support",
            day=Weekday.SUNDAY,
            intent=create_intent(
                minimum=30,
                maximum=90,
            ),
        ),
    )

    result = allocate_session_durations(
        slots=slots,
        target_load=185.0,
        reference_weekly_duration_minutes=255.0,
        long_endurance_reference_minutes=173.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert durations["long"] == 165

    assert all(
        durations[slot_id] >= 30
        for slot_id in (
            "quality",
            "easy",
            "support",
        )
    )

    assert sum(durations.values()) == 255


def test_long_endurance_reference_respects_slot_maximum() -> None:
    """La baseline longue ne dépasse jamais le plafond du créneau."""

    slots = (
        create_slot(
            slot_id="long",
            day=Weekday.MONDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.LONG_ENDURANCE,
                importance=SessionIntentImportance.KEY,
                minimum=60,
                maximum=140,
            ),
        ),
        create_slot(
            slot_id="easy",
            day=Weekday.WEDNESDAY,
            intent=create_intent(
                minimum=30,
                maximum=90,
            ),
        ),
    )

    result = allocate_session_durations(
        slots=slots,
        target_load=185.0,
        reference_weekly_duration_minutes=255.0,
        long_endurance_reference_minutes=173.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert durations["long"] == 140

def test_extra_weekly_volume_is_absorbed_by_aerobic_before_threshold() -> None:
    """Le surplus de volume privilégie l'aérobie plutôt que le seuil."""

    threshold = create_slot(
        slot_id="threshold",
        day=Weekday.MONDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.UPHILL_THRESHOLD,
            importance=SessionIntentImportance.KEY,
            minimum=60,
            maximum=105,
        ),
    )

    easy_1 = create_slot(
        slot_id="easy-1",
        day=Weekday.WEDNESDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.AEROBIC_EASY,
            importance=SessionIntentImportance.SUPPORT,
            minimum=45,
            maximum=120,
        ),
    )

    easy_2 = create_slot(
        slot_id="easy-2",
        day=Weekday.FRIDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.AEROBIC_EASY,
            importance=SessionIntentImportance.SUPPORT,
            minimum=45,
            maximum=120,
        ),
    )

    long_run = create_slot(
        slot_id="long",
        day=Weekday.SUNDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.LONG_ENDURANCE,
            importance=SessionIntentImportance.KEY,
            minimum=90,
            maximum=240,
        ),
    )

    result = allocate_session_durations(
        slots=(
            threshold,
            easy_1,
            easy_2,
            long_run,
        ),
        target_load=185.0,
        reference_weekly_duration_minutes=420.0,
        long_endurance_reference_minutes=175.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert sum(durations.values()) == 420

    assert durations["long"] == 210

    assert durations["threshold"] <= 90

    assert durations["easy-1"] >= durations["threshold"]
    assert durations["easy-2"] >= durations["threshold"]


def test_threshold_reaches_functional_duration_before_aerobic_absorbs_surplus() -> None:
    """Une séance seuil atteint une durée fonctionnelle sans absorber le surplus."""

    threshold = create_slot(
        slot_id="threshold",
        day=Weekday.MONDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.UPHILL_THRESHOLD,
            importance=SessionIntentImportance.KEY,
            minimum=30,
            maximum=120,
        ),
    )

    easy_1 = create_slot(
        slot_id="easy-1",
        day=Weekday.WEDNESDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.AEROBIC_EASY,
            importance=SessionIntentImportance.SUPPORT,
            minimum=45,
            maximum=120,
        ),
    )

    easy_2 = create_slot(
        slot_id="easy-2",
        day=Weekday.FRIDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.AEROBIC_EASY,
            importance=SessionIntentImportance.SUPPORT,
            minimum=45,
            maximum=120,
        ),
    )

    long_run = create_slot(
        slot_id="long",
        day=Weekday.SUNDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.LONG_ENDURANCE,
            importance=SessionIntentImportance.KEY,
            minimum=90,
            maximum=240,
        ),
    )

    result = allocate_session_durations(
        slots=(
            threshold,
            easy_1,
            easy_2,
            long_run,
        ),
        target_load=185.0,
        reference_weekly_duration_minutes=420.0,
        long_endurance_reference_minutes=175.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert sum(durations.values()) == 420

    assert durations["long"] == 210

    assert durations["threshold"] >= 60
    assert durations["threshold"] <= 90

    assert durations["easy-1"] >= durations["threshold"]
    assert durations["easy-2"] >= durations["threshold"]

def test_recovery_budget_surplus_is_allocated_to_easy_aerobic() -> None:
    """Le volume recovery restant doit être absorbé par l'EF."""

    slots = (
        create_slot(
            slot_id="easy-1",
            day=Weekday.MONDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=45,
                maximum=120,
            ),
        ),
        create_slot(
            slot_id="strength",
            day=Weekday.WEDNESDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=15,
                maximum=25,
            ),
        ),
        create_slot(
            slot_id="easy-2",
            day=Weekday.FRIDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=45,
                maximum=120,
            ),
        ),
        create_slot(
            slot_id="easy-3",
            day=Weekday.SUNDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=45,
                maximum=120,
            ),
        ),
    )

    result = allocate_session_durations(
        slots=slots,
        target_load=320.0,
        reference_weekly_duration_minutes=270.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert sum(durations.values()) == 270

    assert durations["strength"] <= 25

    easy_total = (
        durations["easy-1"]
        + durations["easy-2"]
        + durations["easy-3"]
    )

    assert easy_total == 245


def test_long_reference_without_long_slot_still_reconciles_weekly_budget() -> None:
    """Une référence de SL ne doit pas perdre du volume sans slot de SL."""

    slots = (
        create_slot(
            slot_id="easy-1",
            day=Weekday.MONDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=45,
                maximum=120,
            ),
        ),
        create_slot(
            slot_id="strength",
            day=Weekday.WEDNESDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.STRENGTH_LOWER_BODY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=15,
                maximum=25,
            ),
        ),
        create_slot(
            slot_id="easy-2",
            day=Weekday.FRIDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=45,
                maximum=120,
            ),
        ),
        create_slot(
            slot_id="easy-3",
            day=Weekday.SUNDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.AEROBIC_EASY,
                importance=SessionIntentImportance.SUPPORT,
                minimum=45,
                maximum=120,
            ),
        ),
    )

    result = allocate_session_durations(
        slots=slots,
        target_load=320.0,
        reference_weekly_duration_minutes=270.0,
        long_endurance_reference_minutes=150.0,
    )

    durations = {
        item.slot_id: item.duration_minutes
        for item in result
    }

    assert sum(durations.values()) == 270
    assert durations["strength"] <= 25

    easy_total = (
        durations["easy-1"]
        + durations["easy-2"]
        + durations["easy-3"]
    )

    assert easy_total == 245


def test_long_endurance_progresses_with_weekly_volume() -> None:
    long_run = create_slot(
        slot_id="long",
        day=Weekday.SUNDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.LONG_ENDURANCE,
            importance=SessionIntentImportance.KEY,
            minimum=90,
            maximum=240,
        ),
    )

    easy = create_slot(
        slot_id="easy",
        day=Weekday.WEDNESDAY,
        intent=create_intent(
            stimulus=TrainingStimulus.AEROBIC_EASY,
            importance=SessionIntentImportance.SUPPORT,
            minimum=45,
            maximum=120,
        ),
    )

    def long_duration(
        weekly_minutes: float,
    ) -> int:
        result = allocate_session_durations(
            slots=(
                easy,
                long_run,
            ),
            target_load=200.0,
            reference_weekly_duration_minutes=weekly_minutes,
            long_endurance_reference_minutes=150.0,
        )

        durations = {
            item.slot_id: item.duration_minutes
            for item in result
        }

        return durations["long"]

    assert long_duration(300.0) == 150
    assert long_duration(360.0) == 180
    assert long_duration(420.0) == 210


def test_short_week_drops_a_session_rather_than_the_long_run():
    """Semaine raccourcie : le footing part, la sortie longue reste (60 → 100 min)."""

    from opencoach.planning.sessions.duration.allocator import make_room_for_long_run

    def slot(index, day, stimulus, minimum, importance=SessionIntentImportance.SUPPORT):
        return create_slot(
            slot_id=f"s{index}",
            day=day,
            intent=create_intent(stimulus=stimulus, minimum=minimum, maximum=240, importance=importance),
        )

    slots = (
        slot(1, Weekday.MONDAY, TrainingStimulus.AEROBIC_ENDURANCE, 55),
        slot(2, Weekday.THURSDAY, TrainingStimulus.UPHILL_THRESHOLD, 55, SessionIntentImportance.KEY),
        slot(3, Weekday.FRIDAY, TrainingStimulus.AEROBIC_EASY, 45),
        slot(4, Weekday.FRIDAY, TrainingStimulus.STRENGTH_LOWER_BODY, 35),
        slot(5, Weekday.SUNDAY, TrainingStimulus.LONG_ENDURANCE, 60, SessionIntentImportance.KEY),
    )
    kept = make_room_for_long_run(
        slots=slots, target_load=430.0,
        reference_weekly_duration_minutes=248.0, long_endurance_reference_minutes=108.0,
    )
    assert [item.slot_id for item in kept] == ["s1", "s2", "s4", "s5"]
    long_run = next(
        item for item in allocate_session_durations(
            slots=kept, target_load=430.0,
            reference_weekly_duration_minutes=248.0, long_endurance_reference_minutes=108.0,
        )
        if item.slot_id == "s5"
    )
    assert long_run.duration_minutes >= 100

    # Semaine où tout tient : rien n'est retiré.
    assert make_room_for_long_run(
        slots=slots, target_load=430.0,
        reference_weekly_duration_minutes=330.0, long_endurance_reference_minutes=108.0,
    ) == slots


def test_un_footing_reste_plus_court_que_la_sortie_longue_plafonnee():
    # Semaine allégée : sortie longue plafonnée à 85 min, le reste du temps
    # ne retombe pas sur le footing (il faisait 90 min, plus que la sortie longue).
    slots = (
        create_slot(slot_id="easy", day=Weekday.TUESDAY, intent=create_intent(minimum=30, maximum=None)),
        create_slot(slot_id="strength", day=Weekday.THURSDAY, intent=create_intent(stimulus=TrainingStimulus.STRENGTH_LOWER_BODY, minimum=20, maximum=30)),
        create_slot(slot_id="long", day=Weekday.SUNDAY, intent=create_intent(stimulus=TrainingStimulus.LONG_ENDURANCE, minimum=60, maximum=85)),
    )
    result = allocate_session_durations(
        slots=slots,
        target_load=200.0,
        reference_weekly_duration_minutes=200.0,
        long_endurance_reference_minutes=115.0,
    )
    durations = {item.slot_id: item.duration_minutes for item in result}
    assert durations["long"] == 85
    assert durations["easy"] <= 75
