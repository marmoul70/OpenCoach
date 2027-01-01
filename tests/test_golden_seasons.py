"""Saisons de référence : le programme d'un athlète fictif ne change pas sans qu'on le voie.

Un changement voulu du moteur modifie ces saisons : relis le diff semaine par
semaine (c'est le but), puis regénère les références :

    OPENCOACH_UPDATE_GOLDEN=1 pytest -q tests/test_golden_seasons.py
"""

import dataclasses
import datetime as _dt
import difflib
import os

import pytest

from golden_seasons import GOLDEN_DIR, RaceSpec, SeasonSpec, simulate

ZONES = {
    "z1": {"min_bpm": 100, "max_bpm": 135}, "z2": {"min_bpm": 136, "max_bpm": 150}, "z3": {"min_bpm": 151, "max_bpm": 162},
    "z4": {"min_bpm": 163, "max_bpm": 172}, "z5": {"min_bpm": 173, "max_bpm": 188},
}

SEASONS = [
    SeasonSpec(
        name="trail-42km",
        first_monday=_dt.date(2027, 1, 4),
        last_monday=_dt.date(2027, 5, 3),
        profile=dict(
            gender="female", birth_date=_dt.date(1990, 5, 1), weight_kg=60, height_cm=168, max_heart_rate=188, resting_heart_rate=50,
            vma=15.0, threshold_heart_rate_1=150, threshold_heart_rate_2=170, heart_rate_zones=ZONES, weekly_sessions=5,
            weekly_duration_minutes=330, available_days=[1, 3, 4, 5, 6], experience="intermediate", sport_disciplines=["trail_running"],
        ),
        races=[
            RaceSpec(_dt.date(2027, 4, 25), "primary", 42.0, 2000.0),
            RaceSpec(_dt.date(2027, 3, 7), "training", 21.0, 800.0),
        ],
        history=[(1, 50, "Course extérieure", 30), (3, 60, "Course extérieure", 30), (6, 100, "Trail", 300)],
    ),
    SeasonSpec(
        name="route-semi-3-jours",
        first_monday=_dt.date(2027, 1, 4),
        last_monday=_dt.date(2027, 4, 12),
        profile=dict(
            gender="male", birth_date=_dt.date(1982, 9, 1), weight_kg=72, height_cm=178, max_heart_rate=188, resting_heart_rate=52,
            vma=16.5, threshold_heart_rate_1=150, threshold_heart_rate_2=170, heart_rate_zones=ZONES, weekly_sessions=3,
            weekly_duration_minutes=210, available_days=[1, 3, 6], experience="intermediate", sport_disciplines=["road_running"],
        ),
        races=[RaceSpec(_dt.date(2027, 4, 11), "primary", 21.1, 80.0, race_type="road")],
        history=[(1, 45, "Course extérieure", 20), (3, 50, "Course extérieure", 20), (6, 75, "Course extérieure", 40)],
        long_run_growth=3,
    ),
    # Sans course : « Garder la forme » (mode entretien) face à « Gagner en vitesse ».
    *[
        SeasonSpec(
            name=f"sans-course-{goal}",
            first_monday=_dt.date(2027, 1, 4),
            last_monday=_dt.date(2027, 2, 22),
            profile=dict(
                gender="female", birth_date=_dt.date(1988, 3, 1), weight_kg=58, height_cm=165, max_heart_rate=190, resting_heart_rate=50,
                vma=15.5, threshold_heart_rate_1=152, threshold_heart_rate_2=172, heart_rate_zones=ZONES, weekly_sessions=4,
                weekly_duration_minutes=240, available_days=[1, 3, 5, 6], experience="intermediate", sport_disciplines=["road_running"],
                training_goal=goal, training_goal_started_on=_dt.date(2027, 1, 4),
            ),
            races=[],
            history=[(1, 45, "Course extérieure", 20), (3, 50, "Course extérieure", 20), (6, 80, "Course extérieure", 40)],
        )
        for goal in ("maintain", "speed", "fitness", "restart")
    ],
    # « Partir de zéro » : débutant presque sans historique, marche-course.
    SeasonSpec(
        name="sans-course-zero",
        first_monday=_dt.date(2027, 1, 4),
        last_monday=_dt.date(2027, 2, 22),
        profile=dict(
            gender="female", birth_date=_dt.date(1985, 4, 1), weight_kg=68, height_cm=164, max_heart_rate=185, resting_heart_rate=62,
            weekly_sessions=4, weekly_duration_minutes=120, available_days=[0, 2, 4, 5], experience="beginner",
            sport_disciplines=["road_running"], training_goal="zero", training_goal_started_on=_dt.date(2027, 1, 4),
        ),
        races=[],
        history=[(2, 20, "Marche", 0), (5, 30, "Marche", 0)],
        history_weeks=4,
    ),
    # « Préparer un 5 km » : le chrono en solo, préparé comme une course principale.
    SeasonSpec(
        name="chrono-5km",
        first_monday=_dt.date(2027, 1, 4),
        last_monday=_dt.date(2027, 3, 8),
        profile=dict(
            gender="male", birth_date=_dt.date(1993, 6, 1), weight_kg=70, height_cm=176, max_heart_rate=192, resting_heart_rate=55,
            vma=14.0, threshold_heart_rate_1=152, threshold_heart_rate_2=172, heart_rate_zones=ZONES, weekly_sessions=3,
            weekly_duration_minutes=150, available_days=[1, 3, 6], experience="beginner", sport_disciplines=["road_running"],
            training_goal="race_5k", training_goal_started_on=_dt.date(2027, 1, 4),
        ),
        # Le chrono est créé au choix de l'objectif, la veille du premier lundi.
        races=[RaceSpec(_dt.date(2027, 2, 28), "primary", 5.0, 0.0, race_type="road", race_role="time_trial",
                        added_on=_dt.date(2027, 1, 3))],
        history=[(1, 35, "Course extérieure", 10), (3, 35, "Course extérieure", 10), (6, 50, "Course extérieure", 20)],
        long_run_growth=2,
    ),
]

# Même saison, athlète de 56 ans : 72 h entre deux séances dures.
SEASONS.append(
    dataclasses.replace(
        SEASONS[0],
        name="trail-42km-masters",
        profile={**SEASONS[0].profile, "birth_date": _dt.date(1970, 5, 1)},
    )
)

# Même saison, débutant (une séance dure par semaine) et réglage « Prudent », puis « Endurci ».
SEASONS.append(
    dataclasses.replace(
        SEASONS[0],
        name="trail-42km-debutant-prudent",
        profile={**SEASONS[0].profile, "experience": "beginner", "fatigue_tolerance": "prudent"},
    )
)
SEASONS.append(
    dataclasses.replace(
        SEASONS[0],
        name="trail-42km-endurci",
        profile={**SEASONS[0].profile, "fatigue_tolerance": "hardened"},
        races=[SEASONS[0].races[0]],
    )
)


@pytest.mark.parametrize("spec", SEASONS, ids=lambda spec: spec.name)
def test_saison_de_reference(spec, monkeypatch):
    produced = simulate(spec, monkeypatch)
    golden = GOLDEN_DIR / f"{spec.name}.txt"
    if os.environ.get("OPENCOACH_UPDATE_GOLDEN") == "1":
        golden.write_text(produced, encoding="utf-8")
    expected = golden.read_text(encoding="utf-8") if golden.exists() else ""
    if produced != expected:
        diff = "".join(difflib.unified_diff(
            expected.splitlines(keepends=True), produced.splitlines(keepends=True), "référence", "obtenu",
        ))
        pytest.fail(
            f"La saison « {spec.name} » a changé. Si c'est voulu, relis ce diff puis regénère avec "
            f"OPENCOACH_UPDATE_GOLDEN=1 :\n{diff}"
        )
