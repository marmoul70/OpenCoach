from datetime import date, timedelta
from uuid import uuid4

import pytest

from opencoach.coaching.generation.persistence import (
    ExistingTrainingSessionConflictError,
    WeeklyTrainingPersistenceService,
)
from opencoach.coaching.generation.models import (
    GeneratedTrainingWeek,
)
from opencoach.models import (
    TrainingSession,
)
from opencoach.planning.weekly.training_envelope import (
    TrainingPhase,
)

from test_generated_training_session_mapper import (
    create_generated_session,
)


class FakeTrainingSessionRepository:
    def __init__(
        self,
        sessions=(),
    ) -> None:
        self.sessions = list(
            sessions
        )

    def list_sessions_between(
        self,
        athlete_profile_id,
        start_date,
        end_date,
    ):
        del athlete_profile_id

        return [
            session
            for session in self.sessions
            if (
                start_date
                <= session.date
                <= end_date
            )
        ]

    def save_session(
        self,
        athlete_profile_id,
        session,
    ):
        del athlete_profile_id

        if session.id is None:
            session.id = uuid4()
            self.sessions.append(
                session
            )
            return session

        for index, existing in enumerate(
            self.sessions
        ):
            if existing.id == session.id:
                self.sessions[
                    index
                ] = session
                return session

        self.sessions.append(
            session
        )

        return session

    def delete_session(
        self,
        athlete_profile_id,
        session_id,
    ):
        del athlete_profile_id

        self.sessions = [
            session
            for session in self.sessions
            if session.id != session_id
        ]

def create_week():
    generated = (
        create_generated_session()
    )

    return GeneratedTrainingWeek(
        week_start=date(
            2027,
            7,
            5,
        ),
        week_end=date(
            2027,
            7,
            11,
        ),
        phase=TrainingPhase.SPECIFIC,
        sessions=(
            generated,
        ),
        target_load=420.0,
    )


def create_existing_session(
    *,
    status="planned",
):
    return TrainingSession(
        id=uuid4(),
        date=date(
            2027,
            7,
            7,
        ),
        type="easy",
        sport_type="Run",
        title="Ancienne séance",
        description="Ancienne séance.",
        duration_minutes=45,
        status=status,
        planning_key=(
            "2027-07-05:threshold"
        ),
    )



class FakeWeeklyTrainingPlanRepository:
    """Double de test du repository de plan hebdomadaire."""

    def __init__(self) -> None:
        self.saved_plans = []

    def save_plan(self, plan):
        self.saved_plans.append(plan)
        return plan

    def get_plan_for_week(
        self,
        athlete_profile_id,
        week_start,
    ):
        for plan in reversed(
            self.saved_plans
        ):
            if (
                plan.athlete_profile_id
                == athlete_profile_id
                and plan.week_start
                == week_start
            ):
                return plan

        return None


class FakeWeeklyEnvelope:
    """Enveloppe minimale nécessaire à la persistance."""

    def __init__(
        self,
        *,
        week_start,
        week_end,
        phase,
    ) -> None:
        self.week_start = week_start
        self.week_end = week_end
        self.phase = phase
        self.week_type = "loading"

        self.phase_week_index = 1

        self.target_load = 300.0
        self.load_min = 285.0
        self.load_max = 315.0

        self.reference_duration_minutes = 240.0
        self.target_duration_minutes = 240.0
        self.long_endurance_reference_minutes = 90.0

        self.schedule_pressure = "normal"
        self.athlete_schedule_constrained = False


def create_persistence_service(
    repository,
):
    return WeeklyTrainingPersistenceService(
        repository=repository,
        weekly_plan_repository=(
            FakeWeeklyTrainingPlanRepository()
        ),
    )


def create_envelope_for_week(
    week,
):
    return FakeWeeklyEnvelope(
        week_start=week.week_start,
        week_end=week.week_end,
        phase=week.phase,
    )


def test_persists_new_generated_session() -> None:
    repository = (
        FakeTrainingSessionRepository()
    )

    service = (
        create_persistence_service(repository)
    )

    persisted = service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
    )

    assert len(
        persisted
    ) == 1

    assert persisted[0].id is not None

    assert (
        persisted[0].title
        == "Travail au seuil"
    )


def test_existing_planned_session_is_updated() -> None:
    existing = (
        create_existing_session()
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                existing,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    persisted = service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
    )

    assert (
        persisted[0].id
        == existing.id
    )

    assert (
        persisted[0].title
        == "Travail au seuil"
    )


def test_completed_session_is_never_overwritten() -> None:
    repository = (
        FakeTrainingSessionRepository(
            (
                create_existing_session(
                    status="completed"
                ),
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    with pytest.raises(
        ExistingTrainingSessionConflictError
    ):
        service.persist(
            athlete_profile_id=uuid4(),
            week=create_week(),
            envelope=create_envelope_for_week(
                create_week()
            ),
        )

def test_two_sessions_on_same_day_are_independent() -> None:
    first = (
        create_generated_session()
    )

    second = (
        create_generated_session()
    )

    object.__setattr__(
        second,
        "slot_id",
        "strength",
    )

    week = GeneratedTrainingWeek(
        week_start=date(
            2027,
            7,
            5,
        ),
        week_end=date(
            2027,
            7,
            11,
        ),
        phase=TrainingPhase.SPECIFIC,
        sessions=(
            first,
            second,
        ),
    )

    repository = (
        FakeTrainingSessionRepository()
    )

    service = (
        create_persistence_service(repository)
    )

    persisted = service.persist(
        athlete_profile_id=uuid4(),
        week=week,

            envelope=create_envelope_for_week(
                week
            ),    )

    assert len(
        persisted
    ) == 2

    assert (
        persisted[0].planning_key
        != persisted[1].planning_key
    )

def test_obsolete_generated_planned_session_is_removed() -> None:
    """Une ancienne séance générée devenue obsolète est supprimée."""

    obsolete = TrainingSession(
        id=uuid4(),
        date=date(
            2027,
            7,
            9,
        ),
        type="aerobic_easy",
        sport_type="Run",
        title="Ancienne endurance",
        description="Ancienne séance générée.",
        duration_minutes=60,
        status="planned",
        planning_key=(
            "2027-07-05:obsolete-slot"
        ),
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                obsolete,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
    )

    assert all(
        session.id != obsolete.id
        for session in repository.sessions
    )


def test_manual_planned_session_is_preserved() -> None:
    """Une séance planifiée non générée par OpenCoach est conservée."""

    manual = TrainingSession(
        id=uuid4(),
        date=date(
            2027,
            7,
            9,
        ),
        type="aerobic_easy",
        sport_type="Run",
        title="Séance manuelle",
        description="Séance ajoutée manuellement.",
        duration_minutes=45,
        status="planned",
        planning_key=None,
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                manual,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
    )

    assert any(
        session.id == manual.id
        for session in repository.sessions
    )


def test_obsolete_session_with_coros_identity_is_preserved() -> None:
    """Une séance déjà planifiée sur COROS n'est jamais supprimée localement."""
    remote = create_existing_session()
    remote.coros_workout_id = "coros-id-obsolete"
    remote.coros_scheduled_date = remote.date
    remote.coros_sync_status = "synced"
    repository = FakeTrainingSessionRepository((remote,))
    service = create_persistence_service(repository)

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(create_week()),
    )

    assert any(session.id == remote.id for session in repository.sessions)
    assert remote.coros_workout_id == "coros-id-obsolete"


def test_obsolete_session_with_coros_pending_state_is_preserved() -> None:
    remote = create_existing_session()
    remote.coros_sync_status = "pending"
    repository = FakeTrainingSessionRepository((remote,))
    service = create_persistence_service(repository)

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(create_week()),
    )

    assert any(session.id == remote.id for session in repository.sessions)


def test_obsolete_completed_session_is_preserved() -> None:
    """Une ancienne séance réalisée n'est jamais supprimée."""

    completed = TrainingSession(
        id=uuid4(),
        date=date(
            2027,
            7,
            9,
        ),
        type="aerobic_easy",
        sport_type="Run",
        title="Séance réalisée",
        description="Ancienne séance générée.",
        duration_minutes=60,
        status="completed",
        planning_key=(
            "2027-07-05:obsolete-slot"
        ),
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                completed,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
    )

    assert any(
        session.id == completed.id
        for session in repository.sessions
    )

def test_obsolete_session_with_activity_is_preserved() -> None:
    """Une séance liée à une activité n'est jamais supprimée."""

    linked = TrainingSession(
        id=uuid4(),
        date=date(
            2027,
            7,
            9,
        ),
        type="aerobic_easy",
        sport_type="Run",
        title="Séance liée",
        description="Séance générée.",
        duration_minutes=60,
        status="planned",
        planning_key=(
            "2027-07-05:obsolete-slot"
        ),
        activity_id=uuid4(),
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                linked,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
    )

    assert any(
        session.id == linked.id
        for session in repository.sessions
    )


def test_past_obsolete_generated_session_is_preserved_on_refresh() -> None:
    """Une séance passée ne peut pas être supprimée par un refresh."""

    past = TrainingSession(
        id=uuid4(),
        date=date(
            2027,
            7,
            5,
        ),
        type="aerobic_easy",
        sport_type="Run",
        title="Séance passée",
        description="Séance générée avant le refresh.",
        duration_minutes=45,
        status="planned",
        planning_key=(
            "2027-07-05:obsolete-past-slot"
        ),
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                past,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
        reconcile_from_date=date(
            2027,
            7,
            6,
        ),
    )

    assert any(
        session.id == past.id
        for session in repository.sessions
    )


def test_past_generated_session_is_not_overwritten_on_refresh() -> None:
    """Une séance passée avec la même planning_key reste immuable."""

    past = create_existing_session()

    past.date = date(
        2027,
        7,
        5,
    )

    repository = (
        FakeTrainingSessionRepository(
            (
                past,
            )
        )
    )

    service = (
        create_persistence_service(repository)
    )

    original_title = past.title
    original_duration = (
        past.duration_minutes
    )

    persisted = service.persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(
            create_week()
        ),
        reconcile_from_date=date(
            2027,
            7,
            6,
        ),
    )

    assert persisted == ()

    stored = next(
        session
        for session in repository.sessions
        if session.id == past.id
    )

    assert (
        stored.title
        == original_title
    )

    assert (
        stored.duration_minutes
        == original_duration
    )


def test_session_swapped_by_athlete_is_kept_on_regeneration() -> None:
    existing = create_existing_session()
    existing.prescription = {
        "version": 2,
        "blocks": [],
        "athlete_swap": {"original_type": "threshold", "key": "aerobic_easy:1"},
    }
    repository = FakeTrainingSessionRepository((existing,))

    persisted = create_persistence_service(repository).persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(create_week()),
    )

    assert persisted[0].id == existing.id
    assert persisted[0].title == "Ancienne séance"


def _persist(existing, **options):
    repository = FakeTrainingSessionRepository((existing,))
    create_persistence_service(repository).persist(
        athlete_profile_id=uuid4(),
        week=create_week(),
        envelope=create_envelope_for_week(create_week()),
        **options,
    )
    return repository


def test_cancelled_session_is_not_recreated() -> None:
    existing = create_existing_session(status="skipped")

    repository = _persist(existing, reconcile_from_date=create_week().week_start)

    assert [session.status for session in repository.sessions] == ["skipped"]


def test_moved_session_keeps_its_day() -> None:
    existing = create_existing_session(status="planned")
    existing.prescription = {"athlete_move": existing.date.isoformat()}
    existing.date = create_week().week_end

    repository = _persist(existing)

    assert [session.date for session in repository.sessions] == [create_week().week_end]


def test_session_moved_to_next_week_is_not_recreated() -> None:
    existing = create_existing_session(status="planned")
    existing.prescription = {"athlete_move": existing.date.isoformat()}
    existing.date = create_week().week_end + timedelta(days=1)

    repository = _persist(existing)

    assert len(repository.sessions) == 1


def test_volume_change_recomputes_moved_session_at_its_day() -> None:
    from opencoach.coaching.generation.persistence import VOLUME_CHANGE

    existing = create_existing_session(status="planned")
    existing.prescription = {"athlete_move": existing.date.isoformat()}
    existing.date = create_week().week_end
    existing.coros_workout_id = "77"

    token = VOLUME_CHANGE.set(True)
    try:
        repository = _persist(existing)
    finally:
        VOLUME_CHANGE.reset(token)

    [saved] = repository.sessions
    assert saved.id == existing.id
    assert saved.date == create_week().week_end
    assert saved.title != "Ancienne séance"
    assert saved.prescription["athlete_move"] == existing.prescription["athlete_move"]
    assert saved.coros_workout_id == "77"


def test_reduced_week_can_drop_a_moved_session() -> None:
    from opencoach.coaching.generation.persistence import _remove_obsolete_generated_sessions

    existing = create_existing_session(status="planned")
    existing.prescription = {"athlete_move": existing.date.isoformat()}
    for reduced, expected in ((False, 1), (True, 0)):
        repository = FakeTrainingSessionRepository((existing,))
        _remove_obsolete_generated_sessions(
            repository=repository,
            athlete_profile_id=uuid4(),
            existing_sessions=[existing],
            generated_planning_keys=set(),
            reduced_week=reduced,
        )
        assert len(repository.sessions) == expected


def test_volume_change_adopts_a_moved_session_whose_slot_changed() -> None:
    from dataclasses import replace

    from opencoach.coaching.generation.mapper import generated_session_to_training_session
    from opencoach.coaching.generation.persistence import VOLUME_CHANGE

    generated = create_week().sessions[0]
    generated_type = generated_session_to_training_session(
        generated, planning_key="k", existing_id=None
    ).type
    existing = replace(
        create_existing_session(status="planned"),
        type=generated_type,
        planning_key="2027-07-05:ancien-creneau",
        prescription={"athlete_move": "2027-07-06"},
    )

    token = VOLUME_CHANGE.set(True)
    try:
        repository = _persist(existing)
    finally:
        VOLUME_CHANGE.reset(token)

    [saved] = repository.sessions
    assert saved.id == existing.id
    assert saved.planning_key != "2027-07-05:ancien-creneau"


def _warmup_prescription(warmup=20, extended=None):
    prescription = {
        "version": 2,
        "blocks": [
            {"phase": "warmup", "duration_minutes": warmup},
            {"phase": "main", "duration_minutes": 30},
        ],
    }
    if extended:
        prescription["warmup_extended"] = extended
    return prescription


def test_warmup_extended_by_athlete_is_kept_on_regeneration() -> None:
    existing = create_existing_session(status="planned")
    existing.prescription = _warmup_prescription(35, {"from": 20, "to": 35})

    repository = _persist(existing)

    [saved] = repository.sessions
    assert saved.id == existing.id
    assert saved.title == "Ancienne séance"
    assert saved.prescription["warmup_extended"] == {"from": 20, "to": 35}


def test_warmup_extended_survives_a_reduced_week() -> None:
    from opencoach.coaching.generation.persistence import _remove_obsolete_generated_sessions

    existing = create_existing_session(status="planned")
    existing.prescription = _warmup_prescription(35, {"from": 20, "to": 35})
    repository = FakeTrainingSessionRepository((existing,))
    _remove_obsolete_generated_sessions(
        repository=repository,
        athlete_profile_id=uuid4(),
        existing_sessions=[existing],
        generated_planning_keys=set(),
        reduced_week=False,
    )
    assert len(repository.sessions) == 1


def test_athlete_warmup_put_back_on_a_recomputed_session() -> None:
    from dataclasses import replace

    from opencoach.planning.sessions.athlete_swap import with_athlete_warmup

    existing = create_existing_session(status="planned")
    existing.prescription = _warmup_prescription(35, {"from": 20, "to": 35})
    fresh = replace(create_existing_session(), title="Nouvelle", duration_minutes=50, prescription=_warmup_prescription(20))

    kept = with_athlete_warmup(fresh, existing)

    assert kept.prescription["blocks"][0]["duration_minutes"] == 35
    assert kept.duration_minutes == 65
    assert kept.prescription["warmup_extended"]["to"] == 35
    # Nouvel échauffement déjà assez long : rien ne change.
    longer = replace(fresh, prescription=_warmup_prescription(40))
    assert with_athlete_warmup(longer, existing) is longer
