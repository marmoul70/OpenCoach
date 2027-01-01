"""Chaque séance fractionnée est complète, dans l'application et sur la montre."""

from datetime import date
from uuid import uuid4

import pytest

from opencoach.coaching.session_guidance import build_session_guidance
from opencoach.integrations.coros.workout_mapper import (
    map_training_session_to_coros,
)
from opencoach.models import TrainingSession
from opencoach.planning.sessions.prescription import intervals as catalogue
from opencoach.planning.stimulus.training import TrainingStimulus as S

_FAMILIES = {
    S.THRESHOLD: (
        catalogue._THRESHOLD_BASE_VARIANTS
        + catalogue._THRESHOLD_DEVELOPMENT_VARIANTS
    ),
    S.VO2MAX: (
        catalogue._VO2MAX_BASE_VARIANTS
        + catalogue._VO2MAX_DEVELOPMENT_VARIANTS
        + catalogue._VO2MAX_SPECIFIC_VARIANTS
    ),
    S.AEROBIC_ENDURANCE: catalogue._SV1_VARIANTS,
    S.UPHILL_THRESHOLD: (
        catalogue._UPHILL_THRESHOLD_BASE_VARIANTS
        + catalogue._UPHILL_THRESHOLD_DEVELOPMENT_VARIANTS
        + catalogue._UPHILL_THRESHOLD_LONG_CLIMB_VARIANTS
    ),
    S.UPHILL_STRENGTH: catalogue._UPHILL_STRENGTH_VARIANTS,
    S.DOWNHILL_SPECIFICITY: (
        catalogue._DOWNHILL_VARIANTS + catalogue._DOWNHILL_LONG_VARIANTS
    ),
}
_CASES = [
    pytest.param(stimulus, build, id=f"{stimulus.value}-{name}")
    for stimulus, variants in _FAMILIES.items()
    for name, build in variants
]
_INTENSITY = {
    "targets": [
        {
            "reference": "heart_rate",
            "minimum": 140,
            "maximum": 160,
            "unit": "bpm",
            "label": "FC",
        }
    ],
    "guidance": [],
}


def _flatten(sections) -> list[tuple[int, int]]:
    """Étapes dans l'ordre de la montre : (type, secondes)."""

    steps = []
    for section in sections:
        if section.get("intervalGroup"):
            steps += _flatten(section["sets"]) * section["repeats"]
        else:
            steps.append((section["sectionType"], section["targetValue"]))
    return steps


@pytest.mark.parametrize(("stimulus", "build"), _CASES)
def test_every_repetition_and_every_rest_is_there(stimulus, build) -> None:
    intervals = build(90 * 60)
    assert intervals
    expected = []
    for position, interval in enumerate(intervals, start=1):
        work = interval.total_work_seconds // interval.repetitions
        rest = (interval.recovery_duration or 0) * (
            60 if interval.recovery_unit is catalogue.WorkDurationUnit.MINUTES else 1
        )
        # Seul le dernier palier d'une pyramide peut se passer de repos.
        assert work > 0 and (rest > 0 or position == len(intervals))
        expected += [(2, work), (3, rest)] * interval.repetitions
    structure = {
        "type": "intervals",
        "intervals": [
            {
                "repetitions": interval.repetitions,
                "work_duration": interval.work_duration,
                "work_unit": interval.work_unit.value,
                "recovery_duration": interval.recovery_duration,
                "recovery_unit": interval.recovery_unit.value,
            }
            for interval in intervals
        ],
    }
    session = TrainingSession(
        id=uuid4(),
        date=date(2027, 1, 13),
        title="Séance",
        description="Objectif.",
        status="planned",
        type=stimulus.value,
        sport_type="running",
        duration_minutes=90,
        prescription={
            "version": 2,
            "intensity": _INTENSITY,
            "recovery_intensity": _INTENSITY,
            "work_structure": structure,
            "blocks": [
                {
                    "name": "Travail",
                    "phase": "main",
                    "duration_minutes": 60,
                    "description": "Travail. Structure : détail.",
                    "intensity": _INTENSITY,
                }
            ],
        },
    )

    # Montre : tout y est, sauf le repos après la dernière répétition.
    sections = map_training_session_to_coros(session).course["sections"]
    assert _flatten(sections) == expected[:-1]

    # Application : une ligne par série, chacune avec son repos.
    (main,) = build_session_guidance(session).main_set
    assert main.intervals and main.work_total
    assert all(row.recovery for row in main.intervals[:-1])
    assert main.intensity_targets


@pytest.mark.parametrize(("stimulus", "build"), _CASES)
def test_rests_are_counted_in_the_planned_duration(stimulus, build) -> None:
    """Une pyramide prévue pour 35 min ne doit pas en durer 50."""

    for minutes in (25, 35, 45, 60):
        intervals = build(minutes * 60)
        if intervals is None:
            continue
        structure = catalogue.WorkStructure(
            structure_type=catalogue.WorkStructureType.INTERVALS,
            stimulus=stimulus,
            available_minutes=minutes,
            intervals=intervals,
            description="Séance.",
        )
        real = sum(
            item.total_work_seconds + item.repetitions * item.recovery_seconds
            for item in intervals
        ) - intervals[-1].recovery_seconds
        assert structure.planned_seconds == real <= minutes * 60


def test_wall_sit_circuit_goes_to_the_watch_as_three_steps() -> None:
    """La chaise part comme une récupération sans cible, expliquée en clair."""

    intensity = {
        "targets": [
            {"reference": "rpe", "minimum": 7, "maximum": 8, "unit": "/10"}
        ],
        "guidance": [],
    }
    session = TrainingSession(
        id=uuid4(),
        date=date(2027, 1, 15),
        title="Force-endurance en côte",
        description="Objectif. " * 120,
        status="planned",
        type="uphill_strength_endurance",
        sport_type="trail_running",
        duration_minutes=55,
        prescription={
            "version": 2,
            "intensity": intensity,
            "work_structure": {
                "type": "circuit",
                "circuit": {
                    "repetitions": 8,
                    "steps": [
                        {
                            "step_type": "strength",
                            "duration_seconds": 60,
                            "description": "Chaise isométrique",
                        },
                        {
                            "step_type": "work",
                            "duration_seconds": 45,
                            "description": "Course en côte",
                        },
                        {
                            "step_type": "recovery",
                            "duration_seconds": 60,
                            "description": "Récupération active en descente",
                        },
                    ],
                },
            },
            "blocks": [
                {
                    "name": "Circuit chaise-côte",
                    "phase": "main",
                    "duration_minutes": 22,
                    "description": "Circuit. Structure : 8 tours.",
                    "intensity": intensity,
                }
            ],
        },
    )
    course = map_training_session_to_coros(session).course
    assert course["sections"] == [
        {
            "intervalGroup": True,
            "repeats": 8,
            "sets": [
                {"sectionType": 3, "targetType": 2, "targetValue": 60},
                {"sectionType": 2, "targetType": 2, "targetValue": 45},
                {"sectionType": 3, "targetType": 2, "targetValue": 60},
            ],
        }
    ]
    assert course["courseDescription"].startswith(
        "À chaque tour : 1) Récupération 60 s = Chaise isométrique"
    )
    assert "Trail Run" in course["courseDescription"]
    assert len(course["courseDescription"]) <= 1000
