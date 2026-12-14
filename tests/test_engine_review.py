"""Relecture du moteur du 2026-12-13 : un test par bug trouvé."""

from dataclasses import dataclass, replace
from datetime import date, timedelta
from types import SimpleNamespace
from uuid import uuid4

import pytest
from sqlalchemy import select

from opencoach.coaching.programme import (
    IdleHistory,
    reason_not_to_plan,
    restart_decision,
)
from opencoach.coaching.replanning.goal_resolution import (
    CoachingGoalMode,
    resolve_coaching_goal,
)
from opencoach.coaching.weekly_adaptation_planning import (
    apply_weekly_adaptation_to_planning_result,
)
from opencoach.commands.run_weekly_debrief import execute_application
from opencoach.database.models import Race as RaceModel
from opencoach.database.models import TrainingSession, WeeklyTrainingPlan
from opencoach.planning.sessions.athlete_swap import is_athlete_move
from opencoach.planning.sessions.duration import allocate_session_durations
from opencoach.planning.sessions.prescription.intervals import build_work_structure
from opencoach.planning.stimulus.training import TrainingStimulus
from opencoach.planning.trajectory.race_impact import (
    build_primary_race_protection_dates,
)
from opencoach.planning.weekly.schedule_types import Weekday
from opencoach.planning.weekly.training_envelope import TrainingPhase
import test_session_swap as swap_helpers
import test_training_race_impact as impact_helpers
import test_weekly_training_persistence_service as persistence_helpers
from test_programme import context as _context
from test_session_duration_allocator import create_intent, create_slot
from test_session_swap import db as _swap_db
from test_weekly_adaptation_planning_integration import _execute

programme = _context
swap_db = _swap_db


@dataclass
class _Coaching:
    envelope: object
    trajectory_week: object


@dataclass
class _Planning:
    coaching: _Coaching


def _add_race(db, profile, day: date, *, priority: str = "primary", **values):
    race = RaceModel(
        id=uuid4(),
        athlete_profile_id=profile.id,
        date=day,
        name="Course",
        race_type="trail",
        priority=priority,
        distance_km=30.0,
        elevation_gain_m=900.0,
        status="planned",
        **values,
    )
    db.add(race)
    db.commit()
    return race


def _sessions(db):
    db.expire_all()
    return db.scalars(select(TrainingSession)).all()


def test_eve_of_the_main_goal_is_protected(programme):
    client, db, profile = programme
    race_day = date.today() + timedelta(days=2)
    _add_race(db, profile, race_day)

    assert client.post("/api/coach/programme").status_code == 200

    for session in _sessions(db):
        assert session.date != race_day
        if session.date == race_day - timedelta(days=1):
            assert session.duration_minutes <= 40
            assert session.type in {"pre_race_activation", "recovery", "aerobic_easy"}


def test_main_goal_run_on_the_first_day_of_the_week(programme):
    client, db, profile = programme
    _add_race(db, profile, date.today())

    assert client.post("/api/coach/programme").status_code == 200
    assert all(session.date != date.today() for session in _sessions(db))


def test_goal_of_the_day_is_no_longer_a_target():
    race = replace(
        impact_helpers.race(distance_km=40, elevation_gain_m=1200),
        priority="primary",
    )
    resolution = resolve_coaching_goal(planning_date=race.date, primary_race=race)
    assert resolution.mode is CoachingGoalMode.MAINTENANCE


def test_main_goal_protects_its_last_three_days():
    race = replace(
        impact_helpers.race(distance_km=60, elevation_gain_m=3000),
        priority="primary",
    )
    dates = build_primary_race_protection_dates(
        race=race, history_metrics=impact_helpers.metrics()
    )
    assert dates == tuple(race.date - timedelta(days=offset) for offset in (3, 2, 1))


def test_capped_load_keeps_a_valid_range():
    """Séance clé manquée en développement : la cible est plafonnée sous
    l'ancien minimum, la semaine doit rester enregistrable."""

    envelope = replace(_execute(), target_load=106.0, load_min=100.7, load_max=111.3)
    planning = _Planning(
        coaching=_Coaching(
            envelope=envelope,
            trajectory_week=SimpleNamespace(progression_reference_before=100.0),
        )
    )
    decision = replace(restart_decision(), maximum_progression_rate=0.0)
    adapted = apply_weekly_adaptation_to_planning_result(
        planning=planning, decision=decision
    ).coaching.envelope

    assert adapted.target_load == pytest.approx(100.0)
    assert adapted.load_min < adapted.target_load < adapted.load_max


def test_sunday_failure_says_why(capsys):
    batch = SimpleNamespace(
        completed=0, already_completed=0, waiting=0, no_debrief=0,
        planned_without_debrief=0, failed=1,
        results=(SimpleNamespace(reason="Étape en échec.", error="ValueError: charge"),),
    )
    application = SimpleNamespace(execute=lambda **_: batch)
    assert execute_application(application, reference_date=date.today(), now=None) == 1
    assert "[ERREUR] Étape en échec. ValueError: charge" in capsys.readouterr().out


def test_quality_session_never_absorbs_the_whole_week():
    slots = (
        create_slot(
            slot_id="quality",
            day=Weekday.WEDNESDAY,
            intent=create_intent(stimulus=TrainingStimulus.THRESHOLD),
        ),
        create_slot(
            slot_id="core",
            day=Weekday.FRIDAY,
            intent=create_intent(
                stimulus=TrainingStimulus.STRENGTH_CORE, minimum=10, maximum=10
            ),
        ),
    )
    durations = {
        item.slot_id: item.duration_minutes
        for item in allocate_session_durations(
            slots=slots, target_load=400, reference_weekly_duration_minutes=300
        )
    }
    assert durations["quality"] <= 90


@pytest.mark.parametrize("phase", [TrainingPhase.BUILD, TrainingPhase.SPECIFIC])
def test_short_threshold_session_is_split_into_blocks(phase):
    for week in range(1, 6):
        structure = build_work_structure(
            stimulus=TrainingStimulus.THRESHOLD,
            phase=phase,
            available_minutes=20,
            phase_week_index=week,
        )
        assert structure.intervals


def test_stop_that_ends_is_not_an_abandoned_account():
    history = IdleHistory(
        next_week_planned=False,
        recently_active=False,
        planned_this_week=True,
        planned_three_weeks_ago=True,
    )
    assert reason_not_to_plan(history)
    assert reason_not_to_plan(replace(history, returning_from_stop=True)) is None


def _near_race(days: int) -> dict:
    return {
        "date": (date.today() + timedelta(days=days)).isoformat(),
        "name": "Course de dernière minute",
        "race_type": "trail",
        "priority": "training",
        "distance_km": 20.0,
        "elevation_gain_m": 300.0,
        "status": "planned",
    }


def test_near_training_race_frees_its_day(programme):
    client, db, _ = programme
    client.post("/api/coach/programme")
    target = next(
        (item.date for item in _sessions(db) if item.date > date.today()), None
    )
    if target is None or target > date.today() + timedelta(
        days=6 - date.today().weekday()
    ):
        pytest.skip("Programme de la semaine suivante.")

    response = client.post(
        "/api/races", json=_near_race((target - date.today()).days)
    )
    assert response.status_code == 201, response.text
    assert all(session.date != target for session in _sessions(db))


def test_race_is_saved_even_without_training_days(programme):
    client, db, profile = programme
    profile.available_days = []
    db.commit()

    response = client.post("/api/races", json=_near_race(5) | {"priority": "primary"})

    assert response.status_code == 201
    assert response.json()["planning_warning"]
    assert not db.scalars(select(WeeklyTrainingPlan)).all()


def test_regeneration_does_not_double_a_moved_session():
    week = persistence_helpers.create_week()
    moved = persistence_helpers.create_existing_session()
    moved.planning_key = "2027-07-05:ancien-creneau"
    moved.prescription = {"athlete_move": moved.date.isoformat()}
    # Même jour que la séance recalculée : une seule course est gardée.
    moved.date = week.sessions[0].date

    repository = persistence_helpers._persist(moved)

    assert [session.id for session in repository.sessions] == [moved.id]


def test_slot_recomputed_in_the_past_does_not_leave_a_duplicate():
    week = persistence_helpers.create_week()
    stale = persistence_helpers.create_existing_session()
    stale.date = week.week_end

    repository = persistence_helpers._persist(
        stale, reconcile_from_date=week.sessions[0].date + timedelta(days=1)
    )

    assert repository.sessions == []


def test_swapping_a_moved_session_keeps_the_chosen_day(swap_db):
    service, row = swap_helpers._setup(swap_db)
    row.prescription = {**(row.prescription or {}), "athlete_move": "2026-12-14"}
    swap_db.commit()

    saved = service.apply(row.id, service.options(row.id)[-1].key)

    assert is_athlete_move(saved)
