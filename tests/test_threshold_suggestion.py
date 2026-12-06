from opencoach.physiology.threshold_suggestion import suggest_threshold


ZONES = {
    "z1": {"max_bpm": 131},
    "z2": {"max_bpm": 149},
    "z3": {"max_bpm": 157},
    "z4": {"max_bpm": 168},
    "z5": {"max_bpm": 174},
}


def test_watch_threshold_is_proposed_with_recalculated_zones() -> None:
    suggestion = suggest_threshold(
        measured_thresholds=[172] * 20 + [170] * 2,
        current_threshold_bpm=None,
        current_zones=ZONES,
        max_heart_rate=190,
    )

    assert suggestion is not None
    assert suggestion.lactate_threshold_bpm == 172
    assert suggestion.activity_count == 20
    assert suggestion.proposed_zone_max_bpm == {
        "z1": 144,
        "z2": 153,
        "z3": 162,
        "z4": 170,
        "z5": 190,
    }
    assert "zone 4" in suggestion.reason


def test_no_suggestion_when_profile_already_matches() -> None:
    aligned = {**ZONES, "z4": {"max_bpm": 171}}

    assert suggest_threshold(
        measured_thresholds=[172] * 10,
        current_threshold_bpm=171,
        current_zones=aligned,
        max_heart_rate=190,
    ) is None


def test_no_suggestion_without_enough_measurements() -> None:
    assert suggest_threshold(
        measured_thresholds=[172, 172],
        current_threshold_bpm=None,
        current_zones=ZONES,
        max_heart_rate=190,
    ) is None
