"""Point faible face à la prochaine course, et ce qu'il change dans la rotation."""

from datetime import date, timedelta

import pytest

from opencoach.coaching.weak_point import Measures, TargetRace, find_weak_point, minetti_cost
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.weekly.trail_rotation import _quality_stimuli, running_stimulus
from opencoach.planning.weekly.training_envelope import TrainingPhase
from opencoach.planning.weekly.training_focus import (
    FOCUS_LABELS,
    focus_effect,
    focused_cycle,
    two_weeks_in_three,
)
from opencoach.training.climb_profile import GRADE_BUCKETS, bucket_index

TRAIL = TargetRace("Trail des Crêtes", date(2027, 4, 4), 42, 1500, 330)
TEN_K = TargetRace("10 km de Montclair", date(2027, 4, 4), 10, 20, 48)
MONDAY = date(2027, 1, 4)


def _slopes(up=0.9, down=0.9):
    """Montées à ``up`` fois le coût théorique, descentes douces à ``down`` fois le plat."""

    factors = {}
    for low, high, grade in GRADE_BUCKETS:
        if grade > 0:
            factors[bucket_index(grade)] = minetti_cost(grade) * up
        elif grade < 0:
            factors[bucket_index(grade)] = down
    return factors


def test_cout_theorique_des_pentes():
    assert minetti_cost(0) == 1
    assert 1.5 < minetti_cost(0.09) < 1.65


@pytest.mark.parametrize(("measures", "expected"), [
    (Measures(grade_factors=_slopes(up=1.12)), "climb"),
    (Measures(grade_factors=_slopes(down=1.05)), "descent"),
    (Measures(grade_factors=_slopes(), drift_percent=11), "endurance"),
    (Measures(grade_factors=_slopes(), race_fade=0.28), "endurance"),
    (Measures(grade_factors=_slopes(), threshold_share=0.78), "threshold"),
    (Measures(grade_factors=_slopes(), drift_percent=3, race_fade=0.1), "balanced"),
    (Measures(), "unknown"),
])
def test_le_plus_couteux_ressort(measures, expected):
    assert find_weak_point(TRAIL, measures).key == expected


def test_seul_ce_qui_sert_la_course_compte():
    # Ni les pentes ni la tenue sur 3 h n'ont d'importance pour un 10 km.
    hilly = Measures(grade_factors=_slopes(up=1.3, down=1.2), drift_percent=15)
    assert find_weak_point(TEN_K, hilly).key == "unknown"
    assert find_weak_point(TEN_K, Measures(threshold_share=0.92)).key == "vma"
    # Sur un long trail, la VMA n'est jamais le frein.
    assert find_weak_point(TRAIL, Measures(threshold_share=0.92)).key == "balanced"


def test_le_plus_severe_d_abord():
    weak = find_weak_point(TRAIL, Measures(grade_factors=_slopes(up=1.06), drift_percent=16))
    assert [item.key for item in weak.findings][:2] == ["endurance", "climb"]
    assert "16 %" in weak.finding("endurance").reason


@pytest.mark.parametrize("phase", [TrainingPhase.BUILD, TrainingPhase.SPECIFIC])
@pytest.mark.parametrize(("focus", "stimulus"), [
    ("endurance", TrainingStimulus.AEROBIC_ENDURANCE),
    ("threshold", TrainingStimulus.THRESHOLD),
    ("vma", TrainingStimulus.VO2MAX),
])
@pytest.mark.parametrize("alternating", [False, True])
def test_la_priorite_revient_une_fois_sur_deux_sans_rien_perdre(phase, focus, stimulus, alternating):
    step = 2 if alternating else 1  # une semaine en courant sur deux
    seen = [
        running_stimulus(phase, MONDAY + timedelta(weeks=week), focus=focus, alternating=alternating)
        for week in range(0, 4 * step, step)
    ]
    assert seen.count(stimulus) == 2
    assert len(set(seen)) == 3


def test_sans_priorite_rien_ne_change():
    cycle = (TrainingStimulus.VO2MAX, TrainingStimulus.THRESHOLD)
    for focus in (None, "balanced", "unknown", "climb"):
        assert focused_cycle(cycle, focus) == cycle
    for focus in ("balanced", "unknown"):
        for phase in (TrainingPhase.BUILD, TrainingPhase.SPECIFIC):
            for week in range(12):
                day = MONDAY + timedelta(weeks=week)
                assert running_stimulus(phase, day, focus=focus, alternating=True) is running_stimulus(phase, day)


@pytest.mark.parametrize(("focus", "wanted"), [
    ("climb", TrainingStimulus.UPHILL_STRENGTH_ENDURANCE),
    ("descent", TrainingStimulus.DOWNHILL_SPECIFICITY),
])
def test_relief_deux_semaines_sur_trois_avec_toujours_du_courant(focus, wanted):
    weeks = [MONDAY + timedelta(weeks=week) for week in range(6)]
    two = [
        _quality_stimuli(
            phase=TrainingPhase.SPECIFIC,
            current=(TrainingStimulus.THRESHOLD, TrainingStimulus.VO2MAX),
            hill_week=index % 2 == 0,
            focus=focus,
            often=two_weeks_in_three(week),
        )
        for index, week in enumerate(weeks)
    ]
    assert all(item[0] is TrainingStimulus.THRESHOLD and len(item) == 2 for item in two)
    assert sum(item[1] is wanted for item in two) == 4


def test_semaine_a_une_seance_dure_le_courant_reste_varie():
    running = {
        running_stimulus(TrainingPhase.SPECIFIC, MONDAY + timedelta(weeks=week), focus="climb", alternating=True)
        for week in range(12)
        if not two_weeks_in_three(MONDAY + timedelta(weeks=week))
    }
    assert len(running) == 3


def test_chaque_priorite_explique_son_effet():
    for focus in FOCUS_LABELS:
        for trail in (True, False):
            assert focus_effect(focus, trail=trail).endswith(".")
