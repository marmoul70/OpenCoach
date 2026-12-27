from datetime import date

from opencoach.coaching.coach_reading import PlannedPeak
from opencoach.coaching.week_outlook import (
    OutlookActivity,
    OutlookRace,
    OutlookSession,
    build_week_outlook,
)
from opencoach.equipment.activity_classification import (
    ActivityEquipmentCategory,
    classify_sport_type,
)


WEEK = date(2026, 12, 7)
RACE = OutlookRace(
    name="Trail du matin",
    date=date(2027, 2, 6),
    priority="training",
    distance_km=42,
    elevation_gain_m=1300,
    target_time_minutes=360,
    planned_peak=PlannedPeak(200, date(2027, 1, 11)),
)


def by_category(items):
    return {item.category: item for item in items}


def sessions():
    return (
        OutlookSession(WEEK, "uphill_strength", "Force en montée", 45, "planned"),
        OutlookSession(date(2026, 12, 9), "aerobic_easy", "Endurance facile", 45, "planned"),
        OutlookSession(date(2026, 12, 13), "long_endurance", "Sortie longue", 150, "planned", 400),
    )


def test_key_session_long_run_and_race_peak() -> None:
    items = by_category(
        build_week_outlook(
            week_start=WEEK,
            sessions=sessions(),
            previous_long_run_minutes=100,
            previous_week_activities=(),
            next_race=RACE,
        )
    )

    assert items["key_session"].message.startswith("Force en montée, lundi")
    long_run = items["long_run"].message
    assert "2 h 30" in long_run
    assert "400 m de D+" in long_run
    assert "50 min de plus" in long_run
    assert "3 h 20" in long_run
    assert "janvier" in long_run


def test_long_run_compared_to_what_was_really_run() -> None:
    items = by_category(
        build_week_outlook(
            week_start=WEEK,
            sessions=sessions(),
            previous_long_run_minutes=100,
            previous_week_activities=(OutlookActivity("TrailRun", 125.4), OutlookActivity("Yoga", 50)),
            next_race=None,
        )
    )
    long_run = items["long_run"].message
    assert "25 min de plus que ta plus longue de la semaine passée (2 h 05)" in long_run
    assert "Objectif" not in long_run


def test_cross_training_counts_other_sports_including_raw_coros_codes() -> None:
    items = by_category(
        build_week_outlook(
            week_start=WEEK,
            sessions=(),
            previous_long_run_minutes=None,
            previous_week_activities=(
                OutlookActivity("Natation piscine", 59),
                OutlookActivity("COROS (201)", 30),
                OutlookActivity("Course extérieure", 35),
            ),
            next_race=None,
        )
    )

    message = items["cross_training"].message
    assert "1 séance de natation" in message
    assert "1 séance de vélo" in message
    assert "1 h 29" in message


def test_missing_profile_fields_are_listed() -> None:
    items = by_category(
        build_week_outlook(
            week_start=WEEK,
            sessions=(),
            previous_long_run_minutes=None,
            previous_week_activities=(),
            next_race=None,
            missing_profile_fields=("nutrition", "threshold_heart_rate_2"),
        )
    )

    assert "glucides" in items["profile"].message
    assert "seuil 2" in items["profile"].message


def test_empty_week_has_no_item() -> None:
    assert build_week_outlook(
        week_start=WEEK,
        sessions=(),
        previous_long_run_minutes=None,
        previous_week_activities=(),
        next_race=None,
    ) == ()


def test_coros_french_labels_are_classified_for_shoes() -> None:
    assert classify_sport_type("Course extérieure") is ActivityEquipmentCategory.ROAD_RUNNING
    assert classify_sport_type("Trail") is ActivityEquipmentCategory.TRAIL_RUNNING
    assert classify_sport_type("Vélo d'intérieur") is ActivityEquipmentCategory.CYCLING
