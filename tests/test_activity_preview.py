from datetime import datetime
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.api.app import create_app
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.base import Base
from opencoach.database.models import Activity as ActivityModel
from opencoach.database.models import ActivityDetail as ActivityDetailModel
from opencoach.database.models import ActivityStream as ActivityStreamModel
from opencoach.database.session import get_db
from opencoach.training.activity_preview import (
    build_activity_preview,
    build_heart_rate_preview,
    build_track_preview,
)


def test_track_preview_fits_a_centered_square():
    latitudes = [45.0 + index * 0.001 for index in range(200)]
    longitudes = [5.0] * 200

    track = build_track_preview(latitudes, longitudes, points=10)

    assert track is not None
    assert len(track) == 10
    # Tracé nord-sud : centré horizontalement, du bas (sud) vers le haut.
    assert all(x == 50.0 for x, _ in track)
    assert track[0][1] == 100.0
    assert track[-1][1] == 0.0


def test_track_preview_ignores_missing_and_null_island_points():
    track = build_track_preview(
        [None, 0, 45.0, 45.01, True],
        [None, 0, 5.0, 5.01, 5.0],
    )

    assert track is not None
    assert len(track) == 2


def test_track_preview_needs_movement():
    assert build_track_preview([45.0, 45.0], [5.0, 5.0]) is None
    assert build_track_preview([45.0], [5.0]) is None
    assert build_track_preview([], []) is None


def test_heart_rate_preview_averages_slices():
    values = [100] * 50 + [160] * 50 + [None, 0, 300]

    preview = build_heart_rate_preview(values, points=4)

    assert preview == [100, 100, 160, 160]


def test_heart_rate_preview_keeps_short_streams():
    assert build_heart_rate_preview([120, 130, 140]) == [120, 130, 140]
    assert build_heart_rate_preview([120]) is None


def test_activity_preview_is_none_without_usable_streams():
    assert build_activity_preview({}) is None
    assert build_activity_preview({"heartrate": [None]}) is None


def _client_with_database():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return engine


def _insert_activity(session: Session, profile_id, provider_id: str, streams: dict) -> ActivityModel:
    activity = ActivityModel(
        athlete_profile_id=profile_id,
        provider="coros",
        provider_activity_id=provider_id,
        name="Sortie",
        sport_type="Run",
        start_at=datetime(2026, 12, 1, 8, 0),
    )
    session.add(activity)
    session.flush()
    session.add(ActivityDetailModel(activity_id=activity.id, interval_summary=[]))
    session.flush()
    for stream_type, data in streams.items():
        session.add(ActivityStreamModel(activity_id=activity.id, stream_type=stream_type, data=data))
    session.commit()
    return activity


def test_previews_route_returns_only_the_athlete_activities():
    engine = _client_with_database()
    profile_id = uuid4()
    other_profile_id = uuid4()

    with Session(engine) as session:
        mine = _insert_activity(
            session,
            profile_id,
            "1",
            {
                "latitude": [45.0, 45.01, 45.02],
                "longitude": [5.0, 5.01, 5.0],
                "heartrate": [120, 130, 140],
                "cadence": [170, 172, 171],
            },
        )
        _insert_activity(session, other_profile_id, "2", {"heartrate": [120, 130]})
        mine_id = str(mine.id)

    def database():
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    app.dependency_overrides[get_db] = database
    response = TestClient(app).get("/api/activities/previews")

    assert response.status_code == 200
    payload = response.json()
    assert list(payload) == [mine_id]
    assert len(payload[mine_id]["track"]) == 3
    assert payload[mine_id]["heart_rate"] == [120, 130, 140]
