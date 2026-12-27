from datetime import datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from opencoach.training.route_passages import build_track, same_route, segment_duration

# 1 point tous les 10 m vers le nord (≈ 0,00009° de latitude).
STEP_DEG = 10 / 111_195


def _line(n=300, lat0=45.0, lon0=6.0, seconds_per_point=3.0, reverse=False):
    lats = [lat0 + i * STEP_DEG for i in range(n)]
    if reverse:
        lats.reverse()
    lons = [lon0] * n
    times = [i * seconds_per_point for i in range(n)]
    distances = [i * 10.0 for i in range(n)]
    altitudes = [100 + min(i, 100) * 1.0 for i in range(n)]  # +100 m sur le premier km, puis plat
    return lats, lons, times, distances, altitudes


def test_segment_found_in_same_direction_only():
    lats, lons, times, dists, _ = _line()
    ref = build_track("a", lats, lons, times, dists)
    start, end = (lats[0], lons[0]), (lats[100], lons[100])
    assert segment_duration(ref, start, end, 1000) == 300

    faster = build_track("b", *_line(seconds_per_point=2.5)[:4])
    assert segment_duration(faster, start, end, 1000) == 250

    backwards = build_track("c", *_line(reverse=True)[:4])
    assert segment_duration(backwards, start, end, 1000) is None


def test_same_route_needs_matching_shape():
    ref = build_track("a", *_line()[:4])
    assert same_route(ref, build_track("b", *_line(seconds_per_point=2)[:4]))
    shorter = build_track("c", *_line(n=200)[:4])
    assert not same_route(ref, shorter)
    elsewhere = build_track("d", *_line(lon0=6.01)[:4])
    assert not same_route(ref, elsewhere)


def test_passages_endpoint_ranks_current_activity():
    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import Activity, ActivityDetail, ActivityStream, AthleteProfile, User
    from opencoach.database.session import get_db
    from opencoach.services import route_passages

    route_passages._BOX_CACHE.clear()
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        ids = []
        for day, pace, sport in ((1, 3.0, "Trail"), (8, 2.5, "Trail"), (15, 3.5, "Trail"), (20, 2.0, "Marche")):
            activity = Activity(
                athlete_profile_id=profile.id, provider="fit", provider_activity_id=str(uuid4()), name=f"Sortie {day}",
                sport_type=sport, start_at=datetime(2026, 11, 1, 8) + timedelta(days=day),
                distance_m=2990, moving_time_seconds=int(299 * pace),
            )
            db.add(activity)
            db.flush()
            db.add(ActivityDetail(activity_id=activity.id, interval_summary=[]))
            lats, lons, times, dists, alts = _line(seconds_per_point=pace)
            for stream_type, data in (("latitude", lats), ("longitude", lons), ("time", times), ("distance", dists), ("altitude", alts)):
                db.add(ActivityStream(activity_id=activity.id, stream_type=stream_type, data=data))
            ids.append(activity.id)
        db.commit()
        profile_id = profile.id

    def _db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    try:
        http = TestClient(app)
        payload = http.get(f"/api/activities/{ids[0]}/passages").json()
        assert len(payload["segments"]) == 1
        climb = payload["segments"][0]
        # La marche n'est pas comparée aux sorties de course.
        assert climb["kind"] == "climb" and climb["count"] == 3 and climb["rank"] == 2
        assert [effort["current"] for effort in climb["efforts"]] == [False, True, False]
        assert payload["route"]["count"] == 3 and payload["route"]["rank"] == 2
        assert http.get(f"/api/activities/{uuid4()}/passages").status_code == 404

        # Traces gardées en mémoire : une trace remplacée (détail relu) est refaite.
        with Session(engine) as db:
            slower = _line(seconds_per_point=5.0)[2]
            stream = db.query(ActivityStream).filter_by(activity_id=ids[1], stream_type="time").one()
            stream.data = slower
            db.commit()
        climb = http.get(f"/api/activities/{ids[0]}/passages").json()["segments"][0]
        assert climb["count"] == 3 and climb["rank"] == 1
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
