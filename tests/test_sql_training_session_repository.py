from datetime import date, datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from opencoach.database.base import Base
from opencoach.database.models import (
    Activity as ActivityModel,
    AthleteProfile,
    User,
)
from opencoach.database.repositories import (
    SqlTrainingSessionRepository,
)
from opencoach.models import TrainingSession


def create_session():
    engine = create_engine(
        "sqlite:///:memory:",
    )

    Base.metadata.create_all(engine)

    SessionLocal = sessionmaker(
        bind=engine,
        expire_on_commit=False,
    )

    return SessionLocal()


def create_profile(
    db,
) -> AthleteProfile:
    user = User(
        email="local@opencoach.local",
    )

    profile = AthleteProfile(
        user=user,
        first_name="Test",
        last_name="Athlete",
    )

    db.add(profile)
    db.commit()

    return profile


def create_training_session() -> TrainingSession:
    return TrainingSession(
        id=None,
        date=date(2026, 8, 9),
        type="easy",
        title="Endurance fondamentale",
        sport_type="Run",
        description="Course facile en endurance.",
        duration_minutes=60,
        distance_km=9.0,
        elevation_gain_m=100.0,
        intensity="Facile",
        heart_rate_zone="Z2",
        status="planned",
        activity_id=None,
    )


def create_activity(
    db,
    profile: AthleteProfile,
    *,
    provider_activity_id: str,
    hour: int,
    name: str,
    feel: int | None = None,
) -> ActivityModel:
    activity = ActivityModel(
        athlete_profile_id=profile.id,
        provider="intervals",
        provider_activity_id=provider_activity_id,
        name=name,
        sport_type="Run",
        start_at=datetime(
            2026,
            8,
            9,
            hour - 2,
            0,
            tzinfo=timezone.utc,
        ),
        start_at_local=datetime(
            2026,
            8,
            9,
            hour,
            0,
        ),
        distance_m=8000.0,
        moving_time_seconds=3000,
        elevation_gain_m=120.0,
        feel=feel,
    )

    db.add(activity)
    db.commit()
    db.refresh(activity)

    return activity


def test_sql_training_session_repository_inserts_session() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        saved = repository.save_session(
            profile.id,
            create_training_session(),
        )

        assert saved.id is not None
        assert saved.date == date(2026, 8, 9)
        assert saved.type == "easy"
        assert saved.title == "Endurance fondamentale"
        assert saved.sport_type == "Run"
        assert saved.duration_minutes == 60
        assert saved.distance_km == 9.0
        assert saved.status == "planned"
        assert saved.activity_id is None

    finally:
        db.close()


def test_sql_training_session_repository_gets_session() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        saved = repository.save_session(
            profile.id,
            create_training_session(),
        )

        result = repository.get_session(
            profile.id,
            saved.id,
        )

        assert result is not None
        assert result.id == saved.id
        assert result.title == "Endurance fondamentale"
        assert result.status == "planned"

    finally:
        db.close()


def test_sql_training_session_repository_lists_period() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        first = create_training_session()
        first.date = date(2026, 8, 8)

        second = create_training_session()
        second.date = date(2026, 8, 9)
        second.title = "Sortie longue"

        third = create_training_session()
        third.date = date(2026, 8, 15)

        repository.save_session(
            profile.id,
            first,
        )

        repository.save_session(
            profile.id,
            second,
        )

        repository.save_session(
            profile.id,
            third,
        )

        sessions = repository.list_sessions_between(
            profile.id,
            date(2026, 8, 8),
            date(2026, 8, 10),
        )

        assert len(sessions) == 2
        assert sessions[0].date == date(2026, 8, 8)
        assert sessions[1].date == date(2026, 8, 9)
        assert sessions[1].title == "Sortie longue"

    finally:
        db.close()


def test_sql_training_session_repository_updates_status() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        saved = repository.save_session(
            profile.id,
            create_training_session(),
        )

        updated = repository.update_status(
            profile.id,
            saved.id,
            "completed",
        )

        assert updated.status == "completed"

        reloaded = repository.get_session(
            profile.id,
            saved.id,
        )

        assert reloaded is not None
        assert reloaded.status == "completed"

    finally:
        db.close()


def test_sql_training_session_repository_links_activity() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        session = repository.save_session(
            profile.id,
            create_training_session(),
        )

        activity = create_activity(
            db,
            profile,
            provider_activity_id="i-run",
            hour=7,
            name="Morning Course à pied",
            feel=2,
        )

        updated = repository.link_activity(
            profile.id,
            session.id,
            activity.id,
        )

        assert updated.activity_id == activity.id

        detached = repository.link_activity(
            profile.id,
            session.id,
            None,
        )

        assert detached.activity_id is None

    finally:
        db.close()


def test_sql_training_session_repository_lists_same_day_activities() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        first = create_activity(
            db,
            profile,
            provider_activity_id="i-run",
            hour=7,
            name="Morning Course à pied",
            feel=None,
        )

        second = create_activity(
            db,
            profile,
            provider_activity_id="i-walk",
            hour=8,
            name="Morning Marche",
            feel=1,
        )

        activities = (
            repository.list_candidate_activities_for_date(
                profile.id,
                date(2026, 8, 9),
            )
        )

        assert len(activities) == 2

        assert activities[0].id == first.id
        assert activities[0].name == "Morning Course à pied"

        assert activities[1].id == second.id
        assert activities[1].name == "Morning Marche"
        assert activities[1].feel == 1

    finally:
        db.close()


def test_sql_training_session_repository_ignores_other_days() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        activity = ActivityModel(
            athlete_profile_id=profile.id,
            provider="intervals",
            provider_activity_id="i-other-day",
            name="Other Course",
            sport_type="Run",
            start_at=datetime(
                2026,
                8,
                10,
                6,
                0,
                tzinfo=timezone.utc,
            ),
            start_at_local=datetime(
                2026,
                8,
                10,
                8,
                0,
            ),
        )

        db.add(activity)
        db.commit()

        activities = (
            repository.list_candidate_activities_for_date(
                profile.id,
                date(2026, 8, 9),
            )
        )

        assert activities == []

    finally:
        db.close()


def test_training_session_repository_persists_prescription() -> None:
    db = create_session()

    try:
        profile = create_profile(
            db
        )

        prescription = {
            "version": 1,
            "structure": {
                "kind": "intervals",
                "intervals": [
                    {
                        "repetitions": 6,
                        "work": {
                            "duration_seconds": 180,
                        },
                        "recovery": {
                            "duration_seconds": 120,
                        },
                        "target": {
                            "vma_percent_min": 95.0,
                            "vma_percent_max": 100.0,
                        },
                    },
                ],
            },
        }

        training_session = (
            create_training_session()
        )

        training_session.prescription = (
            prescription
        )

        repository = (
            SqlTrainingSessionRepository(
                db
            )
        )

        saved = repository.save_session(
            profile.id,
            training_session,
        )

        assert saved.id is not None

        loaded = repository.get_session(
            profile.id,
            saved.id,
        )

        assert loaded is not None

        assert (
            loaded.prescription
            == prescription
        )

    finally:
        db.close()


def test_sql_training_session_repository_save_preserves_coros_metadata_when_planner_rebuilds_session() -> None:
    db = create_session()
    try:
        profile = create_profile(db)
        repository = SqlTrainingSessionRepository(db)
        original = create_training_session()
        original.coros_workout_id = "coros-remote-123"
        original.coros_scheduled_date = date(2026, 8, 10)
        original.coros_sync_status = "synced"
        original.coros_sync_started_at = datetime(2026, 8, 9, 7, 0)
        original.coros_last_synced_at = datetime(2026, 8, 9, 7, 1)
        original.coros_payload_hash = "a" * 64
        original.coros_sync_error = None
        saved = repository.save_session(profile.id, original)

        rebuilt = create_training_session()
        rebuilt.id = saved.id
        rebuilt.title = "Nouvelle prescription déterministe"
        # The planner's mapper creates a fresh domain model with no COROS metadata.
        updated = repository.save_session(profile.id, rebuilt)

        assert updated.coros_workout_id == "coros-remote-123"
        assert updated.coros_scheduled_date == date(2026, 8, 10)
        assert updated.coros_sync_status == "synced"
        assert updated.coros_sync_started_at == datetime(2026, 8, 9, 7, 0)
        assert updated.coros_last_synced_at == datetime(2026, 8, 9, 7, 1)
        assert updated.coros_payload_hash == "a" * 64
        assert updated.coros_sync_error is None
        assert updated.title == "Nouvelle prescription déterministe"
    finally:
        db.close()


def test_sql_training_session_repository_refuses_delete_when_coros_copy_exists() -> None:
    import pytest
    from opencoach.database.repositories import TrainingSessionRepositoryError

    db = create_session()
    try:
        profile = create_profile(db)
        repository = SqlTrainingSessionRepository(db)
        session = create_training_session()
        session.coros_workout_id = "remote-plan-id"
        session.coros_sync_status = "synced"
        saved = repository.save_session(profile.id, session)

        with pytest.raises(TrainingSessionRepositoryError, match="liée au calendrier COROS"):
            repository.delete_session(profile.id, saved.id)

        assert repository.get_session(profile.id, saved.id) is not None
    finally:
        db.close()


def test_sql_training_session_repository_allows_coros_service_to_clear_sync_error() -> None:
    db = create_session()
    try:
        profile = create_profile(db)
        repository = SqlTrainingSessionRepository(db)
        original = create_training_session()
        original.coros_workout_id = "coros-remote-456"
        original.coros_sync_status = "failed"
        original.coros_sync_error = "Ancienne erreur"
        saved = repository.save_session(profile.id, original)

        synced = repository.get_session(profile.id, saved.id)
        synced.coros_sync_status = "synced"
        synced.coros_last_synced_at = datetime(2026, 8, 9, 7, 1)
        synced.coros_sync_error = None
        updated = repository.save_session(profile.id, synced)

        assert updated.coros_sync_status == "synced"
        assert updated.coros_sync_error is None
        assert updated.coros_workout_id == "coros-remote-456"
    finally:
        db.close()



def test_sql_training_session_repository_claims_legacy_synced_session_without_payload_hash() -> None:
    db = create_session()
    try:
        profile = create_profile(db)
        repository = SqlTrainingSessionRepository(db)
        session = create_training_session()
        session.coros_workout_id = "legacy-coros-plan-id"
        session.coros_sync_status = "synced"
        session.coros_payload_hash = None
        saved = repository.save_session(profile.id, session)

        claimed_at = datetime(2026, 11, 7, 10, 0)
        claimed = repository.claim_coros_workout_push(
            profile.id,
            saved.id,
            "b" * 64,
            claimed_at,
            allow_synced_update=True,
        )

        assert claimed is True
        updated = repository.get_session(profile.id, saved.id)
        assert updated is not None
        assert updated.coros_workout_id == "legacy-coros-plan-id"
        assert updated.coros_sync_status == "pending"
        assert updated.coros_payload_hash == "b" * 64
    finally:
        db.close()


def test_sql_training_session_repository_lists_only_unlinked_activities() -> None:
    db = create_session()

    try:
        profile = create_profile(db)

        repository = SqlTrainingSessionRepository(db)

        linked_activity = create_activity(
            db,
            profile,
            provider_activity_id="i-linked",
            hour=7,
            name="Course déjà liée",
            feel=2,
        )

        available_activity = create_activity(
            db,
            profile,
            provider_activity_id="i-available",
            hour=8,
            name="Renforcement disponible",
            feel=1,
        )

        session = repository.save_session(
            profile.id,
            create_training_session(),
        )

        repository.link_activity(
            profile.id,
            session.id,
            linked_activity.id,
        )

        activities = (
            repository.list_unlinked_activities_for_date(
                profile.id,
                date(2026, 8, 9),
            )
        )

        assert len(activities) == 1

        assert (
            activities[0].id
            == available_activity.id
        )

        assert (
            activities[0].provider_activity_id
            == "i-available"
        )

    finally:
        db.close()
