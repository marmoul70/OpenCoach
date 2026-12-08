from datetime import date, timedelta
from uuid import uuid4

import pytest

from opencoach.coaching.return_to_training_plan import (
    ReturnEngineSnapshot,
    ReturnEpisode,
    answer_final_check,
    apply_athlete_answers,
    build_return_plan,
    episode_is_relevant,
    merge_return_events,
    start_progress,
    step_count,
    validate_step,
)
from opencoach.planning.return_to_training.clearance import (
    ReadinessAnswer,
    ReturnToTrainingReadiness,
)


TODAY = date(2026, 12, 8)


def _episode(kind="injury", days=10, ended_days_ago=1):
    end = TODAY - timedelta(days=ended_days_ago)
    return ReturnEpisode(
        constraint_id=uuid4(),
        kind=kind,
        start_date=end - timedelta(days=days - 1),
        end_date=end,
    )


def test_step_count_follows_engine_policy():
    assert step_count(_episode("injury", days=10)) == 3
    assert step_count(_episode("injury", days=4)) == 2
    assert step_count(_episode("injury", days=40)) == 4
    assert step_count(_episode("illness", days=3)) == 1
    assert step_count(_episode("illness", days=9)) == 2


def test_stopped_episode_pauses_plan():
    episode = _episode(ended_days_ago=-3)

    plan = build_return_plan(episode, None, today=TODAY, usual_weekly_minutes=240)

    assert plan.status == "stopped"
    assert plan.current_step is None
    assert "le plan est en pause" in plan.headline
    assert all(step.state == "locked" for step in plan.steps)


def test_steps_scale_usual_volume_and_need_a_few_days():
    episode = _episode("injury", days=10, ended_days_ago=2)

    plan = build_return_plan(episode, None, today=TODAY, usual_weekly_minutes=240)

    assert plan.status == "returning"
    assert [step.weekly_minutes for step in plan.steps] == [95, 145, 190]
    assert plan.steps[0].state == "current"
    assert plan.requires_clearance
    assert not plan.can_validate
    assert plan.validate_from == episode.end_date + timedelta(days=6)
    with pytest.raises(ValueError):
        validate_step(start_progress(episode), episode=episode, today=TODAY, ok=True)


def test_validation_setback_and_final_check():
    episode = _episode("injury", days=10, ended_days_ago=30)
    progress = start_progress(episode)

    progress = validate_step(progress, episode=episode, today=TODAY - timedelta(days=20), ok=True)
    progress = validate_step(progress, episode=episode, today=TODAY - timedelta(days=14), ok=True)
    assert progress.validated_steps == 2
    progress = validate_step(progress, episode=episode, today=TODAY - timedelta(days=12), ok=False)
    assert progress.validated_steps == 1
    assert progress.setbacks == 1
    progress = validate_step(progress, episode=episode, today=TODAY - timedelta(days=6), ok=True)
    progress = validate_step(progress, episode=episode, today=TODAY - timedelta(days=1), ok=True)

    plan = build_return_plan(episode, progress, today=TODAY, usual_weekly_minutes=None)
    assert plan.status == "final_check"
    assert plan.steps[0].weekly_minutes is None

    # Sans l'accord d'un soignant, la blessure longue reste en reprise.
    waiting = answer_final_check(progress, episode=episode, today=TODAY, symptoms_free=True, feels_ready=True, clearance_confirmed=False)
    assert waiting.completed_on is None
    done = answer_final_check(progress, episode=episode, today=TODAY, symptoms_free=True, feels_ready=True, clearance_confirmed=True)
    assert done.completed_on == TODAY
    plan = build_return_plan(episode, done, today=TODAY, usual_weekly_minutes=None)
    assert plan.status == "completed"
    assert all(step.state == "done" for step in plan.steps)


def test_illness_does_not_need_clearance():
    episode = _episode("illness", days=3, ended_days_ago=10)
    progress = validate_step(start_progress(episode), episode=episode, today=TODAY, ok=True)

    done = answer_final_check(progress, episode=episode, today=TODAY, symptoms_free=True, feels_ready=True, clearance_confirmed=None)

    assert done.completed_on == TODAY


def test_relevance_window():
    old = _episode(ended_days_ago=80)
    assert not episode_is_relevant(old, None, TODAY)
    assert episode_is_relevant(old, start_progress(old), TODAY)
    recent = _episode(ended_days_ago=5)
    assert episode_is_relevant(recent, None, TODAY)


def test_engine_keeps_return_phase_until_athlete_completes():
    episode = _episode("injury", days=10, ended_days_ago=20)

    # Sans suivi : la règle existante (7 jours) n'est pas modifiée.
    assert merge_return_events((), ReturnEngineSnapshot(episode, None), TODAY) == ()

    progress = start_progress(episode)
    events = merge_return_events((), ReturnEngineSnapshot(episode, progress), TODAY)
    assert len(events) == 1
    assert events[0].event_id == f"constraint:{episode.constraint_id}"

    done = answer_final_check(
        validate_step(
            validate_step(
                validate_step(progress, episode=episode, today=TODAY - timedelta(days=12), ok=True),
                episode=episode, today=TODAY - timedelta(days=6), ok=True,
            ),
            episode=episode, today=TODAY - timedelta(days=1), ok=True,
        ),
        episode=episode, today=TODAY, symptoms_free=True, feels_ready=True, clearance_confirmed=True,
    )
    assert merge_return_events(events, ReturnEngineSnapshot(episode, done), TODAY) == ()

    answers = apply_athlete_answers(ReturnToTrainingReadiness(), ReturnEngineSnapshot(episode, done))
    assert answers.blocking_symptoms is ReadinessAnswer.NO
    assert answers.recovery_sufficient is ReadinessAnswer.YES
    assert answers.clearance_confirmed is ReadinessAnswer.YES

    # Des données de récupération mauvaises bloquent toujours.
    blocked = apply_athlete_answers(
        ReturnToTrainingReadiness(recovery_sufficient=ReadinessAnswer.NO),
        ReturnEngineSnapshot(episode, done),
    )
    assert blocked.recovery_sufficient is ReadinessAnswer.NO


def test_same_day_recovery_starts_return_tomorrow():
    episode = ReturnEpisode(constraint_id=uuid4(), kind="illness", start_date=TODAY, end_date=TODAY)

    plan = build_return_plan(episode, start_progress(episode), today=TODAY, usual_weekly_minutes=None)

    assert plan.status == "returning"
    assert plan.validate_from == TODAY + timedelta(days=6)
    assert not plan.can_validate
