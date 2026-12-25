"""Comparateur de deux sorties : courbes au fil de la distance et phrase de synthèse."""

from opencoach.training.activity_compare import clean_series, compare_series, compare_summary, duration_text


def _series(pace_s_per_km: float, hr: float, km: float = 3.0):
    distances, times, hrs = [], [], []
    for step in range(int(km * 100) + 1):  # un point tous les 10 m
        distances.append(step * 10.0)
        times.append(step * 10.0 * pace_s_per_km / 1000)
        hrs.append(hr)
    return clean_series(distances, times, hrs)


def test_courbes_et_ecart_cumule():
    fast, slow = _series(300, 150), _series(330, 145, km=4)
    points = compare_series(fast, slow, same_route=True)
    assert points[0].km == 0 and points[-1].km == 3.0 and len(points) == 31
    middle = points[15]
    assert middle.pace_a == 300 and middle.pace_b == 330 and middle.hr_a == 150 and middle.hr_b == 145
    assert points[-1].gap_s == 90.0  # 30 s/km d'avance sur 3 km
    assert compare_series(fast, slow, same_route=False)[-1].gap_s is None


def test_arrets_et_donnees_trop_courtes():
    assert clean_series([0, 10, 20], [0, 5, 10]) is None
    # Arrêt de 2 min au km 1 : ni l'allure ni le temps ne le comptent.
    distances = [step * 10.0 for step in range(101)] + [1000.0] * 12 + [1000 + step * 10.0 for step in range(1, 101)]
    times = [step * 3.0 for step in range(101)] + [300 + 10.0 * k for k in range(1, 13)] + [420 + step * 3.0 for step in range(1, 101)]
    stopped = clean_series(distances, times)
    assert stopped.times_s[-1] == 600.0
    other = _series(300, 150, km=2)
    points = compare_series(stopped, other, same_route=True)
    assert points[10].pace_a == 300.0 and points[-1].gap_s == 0.0


def test_phrase():
    assert duration_text(371) == "6 min 11" and duration_text(45) == "45 s" and duration_text(3725) == "1 h 02"
    text = compare_summary(same_route=True, time_a=3000, time_b=3090, hr_a=145, hr_b=150, biggest_segment=("dans la montée du km 2,1", 25))
    assert text.startswith("Sur ce parcours, cette sortie est 1 min 30 plus rapide que l'autre.")
    assert "Cœur moyen 5 bpm plus bas." in text and "c'est un progrès" in text
    assert "cette sortie y gagne 25 s" in text
    assert "plus lente" in compare_summary(same_route=True, time_a=3200, time_b=3000, hr_a=None, hr_b=None)
    assert compare_summary(same_route=False, time_a=1, time_b=2, hr_a=140, hr_b=141).startswith("Parcours différents")
    assert compare_summary(same_route=False, time_a=1, time_b=2, hr_a=None, hr_b=None, biggest_segment=("x", 30)).startswith("Parcours en partie communs")


def test_route_refuse_la_sortie_d_un_autre():
    from datetime import datetime
    from uuid import uuid4

    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User
    from opencoach.database.models.activity import Activity
    from opencoach.database.session import get_db

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        users = [User(id=uuid4(), email=f"{uuid4()}@example.test") for _ in range(2)]
        profiles = [AthleteProfile(id=uuid4(), user_id=user.id) for user in users]
        db.add_all(users)
        db.flush()
        db.add_all(profiles)
        ids = [uuid4(), uuid4(), uuid4()]
        owners = [profiles[0].id, profiles[0].id, profiles[1].id]
        for index, (activity_id, owner) in enumerate(zip(ids, owners)):
            db.add(Activity(id=activity_id, athlete_profile_id=owner, provider="coros", provider_activity_id=str(index),
                            name=f"Sortie {index}", sport_type="Run", start_at=datetime(2027, 3, index + 1, 8),
                            distance_m=10000, moving_time_seconds=3000 + index * 60, average_heart_rate=150))
        db.commit()
        mine = profiles[0].id

    def override_db():
        with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: mine
    try:
        client = TestClient(app)
        body = client.get(f"/api/activities/{ids[0]}/compare/{ids[1]}").json()
        assert body["a"]["name"] == "Sortie 0" and body["b"]["pace_s_per_km"] == 306.0 and body["points"] == []
        assert client.get(f"/api/activities/{ids[0]}/compare/{ids[2]}").status_code == 404
        candidates = client.get(f"/api/activities/{ids[0]}/compare-candidates").json()
        # Sans trace GPS, aucune sortie n'est comparable (même trace obligatoire).
        assert candidates == {"same_place": [], "recent": []}
    finally:
        app.dependency_overrides.clear()
    engine.dispose()


def test_sorties_comparables_meme_trace_et_longueur_proche():
    from opencoach.training.activity_compare import comparable_length, track_overlap

    def line(lat0, lon0, km, step_m=20.0):
        count = int(km * 1000 / step_m)
        lats = [lat0 + index * step_m / 111_320 for index in range(count)]
        return lats, [lon0] * count, [index * step_m for index in range(count)]

    boucle = line(45.0, 5.0, 10)
    assert track_overlap(boucle, line(45.0, 5.0003, 10)) > 0.95  # même trace, GPS un peu décalé
    assert track_overlap(boucle, line(45.0, 5.01, 10)) == 0.0  # 800 m à côté
    assert track_overlap(boucle, line(45.0, 5.0, 4)) < 0.7  # bout de la même trace seulement
    assert comparable_length(10_000, 12_400) and comparable_length(10_000, 7_600)
    assert not comparable_length(10_000, 13_000) and not comparable_length(5_000, 20_000)
