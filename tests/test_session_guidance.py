from datetime import date
from uuid import uuid4

import pytest

from opencoach.coaching.session_guidance import (
    build_session_guidance,
)
from opencoach.models import TrainingSession


def session(
    session_type: str,
    *,
    description: str = "",
    intensity: str = "moderate",
    heart_rate_zone: str | None = None,
    duration_minutes: int = 60,
) -> TrainingSession:
    return TrainingSession(
        id=uuid4(),
        date=date(
            2026,
            8,
            28,
        ),
        type=session_type,
        sport_type="Run",
        title=session_type,
        description=description,
        duration_minutes=duration_minutes,
        intensity=intensity,
        heart_rate_zone=heart_rate_zone,
    )


@pytest.mark.parametrize(
    "session_type",
    (
        "aerobic_easy",
        "long_endurance",
        "threshold",
        "vo2max",
        "speed_development",
        "strength_lower_body",
        "rest",
        "supplementary",
    ),
)
def test_known_session_types_have_guidance(
    session_type: str,
) -> None:
    guidance = build_session_guidance(
        session(
            session_type
        )
    )

    assert guidance.objective
    assert guidance.coach_rationale
    assert guidance.main_set
    assert guidance.analysis_targets


def test_threshold_explains_warmup_and_cooldown() -> None:
    guidance = build_session_guidance(
        session(
            "threshold",
            heart_rate_zone="Z4",
        )
    )

    assert guidance.warmup
    assert guidance.cooldown

    assert (
        guidance.main_set[0]
        .heart_rate_target
        == "Z4"
    )


def test_existing_generated_description_is_not_reused_in_guidance() -> None:
    guidance = build_session_guidance(
        session(
            "vo2max",
            description=(
                "6 × 3 min à haute intensité, "
                "récupération 2 min."
            ),
        )
    )

    main_step = guidance.main_set[0]

    assert (
        main_step.description
        == (
            "Réaliser les répétitions prévues "
            "à haute intensité en conservant "
            "une exécution régulière."
        )
    )

    assert (
        "6 × 3 min"
        not in main_step.description
    )


def test_easy_session_explains_low_intensity_goal() -> None:
    guidance = build_session_guidance(
        session(
            "aerobic_easy"
        )
    )

    assert (
        "endurance"
        in guidance.objective.lower()
    )

    assert (
        "heart_rate_drift"
        in guidance.analysis_targets
    )


def test_long_endurance_includes_nutrition_analysis() -> None:
    guidance = build_session_guidance(
        session(
            "long_endurance"
        )
    )

    assert (
        "nutrition"
        in guidance.analysis_targets
    )


def test_unknown_session_type_uses_safe_fallback() -> None:
    guidance = build_session_guidance(
        session(
            "future_new_session"
        )
    )

    assert (
        guidance.session_type
        == "future_new_session"
    )

    assert guidance.main_set


def test_guidance_exposes_structured_intensity_targets() -> None:
    training_session = session(
        "aerobic_easy"
    )

    training_session.prescription = {
        "intensity": {
            "targets": [
                {
                    "reference": "heart_rate",
                    "label": "Fréquence cardiaque",
                    "minimum": 129,
                    "maximum": 152,
                    "unit": "bpm",
                },
                {
                    "reference": "vma_percent",
                    "label": "Pourcentage de VMA",
                    "minimum": 60,
                    "maximum": 70,
                    "unit": "% VMA",
                    "derived": {
                        "vma_kmh": 15.0,
                        "speed_kmh": {
                            "minimum": 9.0,
                            "maximum": 10.5,
                        },
                        "pace_seconds_per_km": {
                            "fastest": 342.857,
                            "slowest": 400.0,
                        },
                    },
                },
                {
                    "reference": "rpe",
                    "label": "Perception de l'effort",
                    "minimum": 2,
                    "maximum": 3,
                    "unit": "/10",
                },
            ],
        },
    }

    guidance = build_session_guidance(
        training_session
    )

    targets = (
        guidance.main_set[
            0
        ].intensity_targets
    )

    assert len(targets) == 3

    heart_rate = targets[0]

    assert (
        heart_rate.reference
        == "heart_rate"
    )
    assert heart_rate.minimum == 129
    assert heart_rate.maximum == 152
    assert heart_rate.unit == "bpm"

    vma = targets[1]

    assert (
        vma.reference
        == "vma_percent"
    )
    assert vma.minimum == 60
    assert vma.maximum == 70

    assert (
        vma.speed_min_kmh
        == 9.0
    )
    assert (
        vma.speed_max_kmh
        == 10.5
    )

    assert (
        vma.pace_slowest_seconds_per_km
        == 400.0
    )

    assert (
        round(
            vma.pace_fastest_seconds_per_km
        )
        == 343
    )

    rpe = targets[2]

    assert rpe.reference == "rpe"
    assert rpe.minimum == 2
    assert rpe.maximum == 3


def test_easy_guidance_blocks_fit_total_session_duration() -> None:
    training_session = session(
        "aerobic_easy",
        duration_minutes=55,
    )

    guidance = build_session_guidance(
        training_session
    )

    warmup_minutes = sum(
        step.duration_minutes or 0
        for step in guidance.warmup
    )
    main_minutes = sum(
        step.duration_minutes or 0
        for step in guidance.main_set
    )
    cooldown_minutes = sum(
        step.duration_minutes or 0
        for step in guidance.cooldown
    )

    assert warmup_minutes == 10
    assert main_minutes == 40
    assert cooldown_minutes == 5

    assert (
        warmup_minutes
        + main_minutes
        + cooldown_minutes
        == training_session.duration_minutes
    )


def test_structured_blocks_preserve_their_exact_durations() -> None:
    training_session = session(
        "aerobic_easy",
        duration_minutes=50,
    )
    training_session.prescription = {
        "version": 1,
        "blocks": [
            {"name": "Échauffement", "duration_minutes": 10},
            {"name": "Bloc principal", "duration_minutes": 30},
            {"name": "Retour au calme", "duration_minutes": 10},
        ],
        "work_structure": {
            "type": "continuous",
            "available_minutes": 30,
            "continuous_minutes": 30,
            "intervals": [],
        },
    }

    guidance = build_session_guidance(training_session)

    assert guidance.warmup[0].duration_minutes == 10
    assert guidance.main_set[0].duration_minutes == 30
    assert guidance.cooldown[0].duration_minutes == 10
    assert sum(
        step.duration_minutes or 0
        for phase in (
            guidance.warmup,
            guidance.main_set,
            guidance.cooldown,
        )
        for step in phase
    ) == training_session.duration_minutes


def test_inconsistent_structured_blocks_keep_legacy_duration_fallback() -> None:
    training_session = session(
        "aerobic_easy",
        duration_minutes=50,
    )
    training_session.prescription = {
        "version": 1,
        "blocks": [
            {"name": "Échauffement", "duration_minutes": 10},
            {"name": "Bloc principal", "duration_minutes": 30},
            {"name": "Retour au calme", "duration_minutes": 5},
        ],
    }

    guidance = build_session_guidance(training_session)

    assert guidance.warmup[0].duration_minutes == 10
    assert guidance.main_set[0].duration_minutes == 35
    assert guidance.cooldown[0].duration_minutes == 5


def _block(name, phase, minutes, description, targets=(), guidance=()):
    return {
        "name": name,
        "phase": phase,
        "duration_minutes": minutes,
        "description": description,
        "intensity": {
            "targets": list(targets),
            "guidance": list(guidance),
        },
    }


_RPE = {
    "reference": "rpe",
    "label": "Perception de l'effort",
    "minimum": 7,
    "maximum": 8,
    "unit": "/10",
}


def test_uphill_session_shows_prescribed_blocks() -> None:
    training_session = session("uphill_strength", duration_minutes=45)
    training_session.title = "Force en montée"
    training_session.prescription = {
        "version": 2,
        "blocks": [
            _block("Échauffement", "warmup", 10, "Mise en route progressive."),
            _block(
                "Répétitions en montée",
                "main",
                22,
                "Montées dynamiques. Structure : 6 × 2 min / récupération 2 min.",
                targets=(_RPE,),
                guidance=("La qualité gestuelle prime.",),
            ),
            _block("Footing facile", "easy", 8, "Course facile."),
            _block("Retour au calme", "cooldown", 5, "Retour au calme."),
        ],
        "work_structure": {
            "type": "repeats",
            "intervals": [
                {
                    "repetitions": 6,
                    "work_duration": 2,
                    "work_unit": "minutes",
                    "recovery_duration": 2,
                    "recovery_unit": "minutes",
                },
            ],
        },
    }

    guidance = build_session_guidance(training_session)

    assert "montée" in guidance.objective
    assert [step.title for step in guidance.warmup] == ["Échauffement"]
    assert [step.title for step in guidance.main_set] == [
        "Répétitions en montée",
        "Footing facile",
    ]
    assert [step.title for step in guidance.cooldown] == ["Retour au calme"]

    main = guidance.main_set[0]
    assert main.duration_minutes == 22
    assert main.intervals[0].work == "6 × 2 min"
    assert main.intervals[0].recovery == "2 min en redescendant tranquillement"
    assert main.work_total == "12 min"
    assert "Structure" not in main.description
    assert "La qualité gestuelle prime." in main.description
    assert main.repetitions == 6
    assert main.recovery_description == "2 min"
    assert main.intensity_targets[0].maximum == 8
    assert "Respecter les consignes" not in main.description
    assert guidance.execution_advice


def test_strength_session_lists_prescribed_exercises() -> None:
    training_session = session("strength_lower_body", duration_minutes=15)
    training_session.prescription = {
        "version": 2,
        "blocks": [
            _block(
                "Renforcement jambes",
                "main",
                15,
                "Exercices : 1) Fentes arrière 3 × 10 par jambe.",
            ),
        ],
        "work_structure": {"type": "strength", "intervals": []},
    }

    guidance = build_session_guidance(training_session)

    main = guidance.main_set[0]
    lines = main.description.splitlines()
    assert lines[:2] == ["Exercices :", "1) Fentes arrière 3 × 10 par jambe"]
    # Fiche d'exécution sous l'exercice.
    assert lines[2].startswith("   → Grand pas en arrière") and "À éviter :" in lines[2]
    assert main.duration_minutes == 15
    # Pas d'échauffement prescrit : la fiche propose une mobilité dynamique.
    assert guidance.warmup[0].title == "Mobilité dynamique"
    assert guidance.cooldown


def test_multi_interval_variant_keeps_block_description() -> None:
    training_session = session("vo2max", duration_minutes=50)
    training_session.prescription = {
        "version": 2,
        "blocks": [
            _block("Échauffement", "warmup", 15, "Footing progressif."),
            _block("Pyramide", "main", 25, "Pyramide 1-2-3-2-1 min."),
            _block("Retour au calme", "cooldown", 10, "Très facile."),
        ],
        "work_structure": {
            "type": "repeats",
            "intervals": [
                {"repetitions": 1, "work_distance_meters": 400},
                {"repetitions": 1, "work_distance_meters": 800},
            ],
        },
    }

    main = build_session_guidance(training_session).main_set[0]

    assert main.title == "Pyramide"
    assert main.description == "Pyramide 1-2-3-2-1 min."
    assert main.repetitions is None


@pytest.mark.parametrize(
    "session_type",
    (
        "uphill_strength",
        "uphill_strength_endurance",
        "uphill_threshold",
        "downhill_specificity",
        "pre_race_activation",
        "recovery",
        "strength_core",
        "race_specific",
    ),
)
def test_new_session_types_have_dedicated_guidance(session_type: str) -> None:
    guidance = build_session_guidance(session(session_type))

    assert guidance.objective != session_type
    assert guidance.execution_advice
    assert "Respecter les consignes" not in guidance.main_set[0].description


def test_exercise_list_is_one_exercise_per_line() -> None:
    from opencoach.coaching.session_guidance import _format_exercise_list

    text = _format_exercise_list(
        "Travail contrôlé. Structure : Exercices : 1) Fentes 3 × 10; "
        "2) Chaise isométrique 3 × 45 s. Récupération 60 à 90 s."
    )

    assert text == (
        "Travail contrôlé.\n"
        "Exercices :\n"
        "1) Fentes 3 × 10\n"
        "2) Chaise isométrique 3 × 45 s\n"
        "   → Dos contre un mur, cuisses parallèles au sol, genoux au-dessus des chevilles, "
        "tiens la position. À éviter : bloquer la respiration.\n"
        "Récupération 60 à 90 s."
    )
