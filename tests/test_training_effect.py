"""Effet de la séance mesuré par la montre, comparé au travail prévu."""

from opencoach.coaching.training_effect import (
    TrainingEffect,
    describe_effect,
    parse_training_effect,
    review_effect,
)

SUMMARY = (
    "Activity summary\nTraining Load: 120\nAerobic TE: 4.1\nAnaerobic TE: 2.2\n"
    "Training Focus: Base\nPerformance: Normal\nPerceived Effort: Easy"
)


def test_lecture_du_resume_coros():
    effect = parse_training_effect({"content": [{"type": "text", "text": SUMMARY}]})
    assert effect == TrainingEffect(aerobic=4.1, anaerobic=2.2, focus="Base")
    assert parse_training_effect("Training Load: 120") is None
    assert parse_training_effect(None) is None


def test_description_en_francais():
    text = describe_effect(TrainingEffect(aerobic=4.1, anaerobic=2.2, focus="Base"))
    assert text == (
        "Effet mesuré par la montre : aérobie 4,1 (fort), anaérobie 2,2 (entretien), "
        "surtout endurance de base."
    )


def test_sortie_facile_trop_dure():
    review = review_effect(TrainingEffect(aerobic=3.9, anaerobic=1.6), "aerobic_easy")
    assert review.verdict == "too_hard"
    assert review.advice.startswith("La prochaine sortie facile, ralentis")
    assert review_effect(TrainingEffect(aerobic=2.6, anaerobic=0.3), "aerobic_easy").verdict == "on_target"


def test_le_relief_laisse_de_la_marge():
    effect = TrainingEffect(aerobic=3.8, anaerobic=1.3)
    assert review_effect(effect, "aerobic_easy").verdict == "too_hard"
    assert review_effect(effect, "aerobic_easy", meters_per_km=30).verdict == "on_target"


def test_fractionne_trop_mou():
    assert review_effect(TrainingEffect(aerobic=2.6, anaerobic=0.8), "vo2max").verdict == "too_soft"
    assert review_effect(TrainingEffect(aerobic=3.4, anaerobic=2.5), "vo2max").verdict == "on_target"
    assert review_effect(TrainingEffect(aerobic=2.7, anaerobic=0.5), "threshold").verdict == "too_soft"
    assert review_effect(TrainingEffect(aerobic=3.6, anaerobic=0.9), "threshold").verdict == "on_target"


def test_sortie_longue_vallonnee():
    effect = TrainingEffect(aerobic=4.1, anaerobic=2.2)
    assert review_effect(effect, "long_endurance", meters_per_km=20).verdict == "on_target"
    assert review_effect(TrainingEffect(aerobic=4.0, anaerobic=2.8), "long_endurance").verdict == "too_hard"


def test_seance_sans_regle():
    assert review_effect(TrainingEffect(aerobic=2.0, anaerobic=0.0), "strength_core").verdict == "unknown"


def test_l_analyse_d_une_sortie_le_dit():
    from opencoach.coaching.activity_analysis import ActivityAnalysisInput, analyze_activity

    analysis = analyze_activity(
        ActivityAnalysisInput(
            sport_type="Run", moving_time_seconds=3000, distance_m=9000, elevation_gain_m=40,
            average_cadence=None, detail=None, session_type="aerobic_easy",
            training_effect=TrainingEffect(aerobic=3.9, anaerobic=1.6),
        )
    )
    assert any("plus que ce qu'une sortie facile" in line for line in analysis.observations)
    assert any(line.startswith("La prochaine sortie facile") for line in analysis.advice)


def test_le_debrief_le_dit():
    from opencoach.coaching.session_debrief import DebriefContext, _context_lines

    review = review_effect(TrainingEffect(aerobic=2.6, anaerobic=0.8), "vo2max")
    lines = list(_context_lines(DebriefContext(effect_review=review), None))
    assert lines == [f"{review.text} {review.advice}"]
