"""Bilan de l'année : chiffres, régularité, records et conseils."""

from datetime import date, timedelta

from opencoach.coaching.season_review import SeasonRace, SeasonRun, build_season_review, same_day_last_year

TODAY = date(2026, 12, 9)


def _run(day, km=10.0, dplus=100.0, minutes=60.0, name="Footing"):
    return SeasonRun(day=day, name=name, distance_km=km, elevation_gain_m=dplus, minutes=minutes)


def _weekly(year, weeks, km=10.0, dplus=100.0):
    start = date(year, 1, 5)
    return [_run(start + timedelta(weeks=index), km, dplus) for index in range(weeks)]


def _review(runs, previous=(), races=(), today=TODAY, year=2026, **options):
    return build_season_review(
        year=year, today=today, runs=list(runs), previous_runs=list(previous), races=list(races), **options
    )


def test_chiffres_regularite_et_temps_forts():
    crete = _run(date(2026, 7, 11), km=61.5, dplus=2965, minutes=723, name="Trail des Crêtes")
    review = _review(
        _weekly(2026, 40) + [crete],
        races=[SeasonRace(date(2026, 7, 11), "Trail des Crêtes", 61.5, 2965, 723)],
        upcoming_races=1,
    )
    assert (review.totals.count, review.totals.distance_km) == (41, 461.5)
    assert (review.active_weeks, review.longest_streak_weeks) == (40, 40)
    assert review.streak_start == date(2026, 1, 5) and review.streak_end == date(2026, 10, 5)
    assert [item.value for item in review.records] == ["61,5 km", "2 965 m", "12 h 03"]
    assert "1 course." in review.headline
    assert sum(month.distance_km for month in review.months) == 461.5
    assert review.months[6].longest.name == "Trail des Crêtes"
    # Les semaines à venir sont présentes mais vides.
    assert len(review.weeks) == 53
    assert review.weeks[-1].distance_km is None
    assert review.cumulative[-1] == 461.5


def test_annee_en_cours_comparee_a_la_meme_date():
    previous = [_run(date(2025, 3, 1), km=100), _run(date(2025, 12, 20), km=300)]
    review = _review([_run(date(2026, 3, 1), km=124)], previous)
    assert review.in_progress
    assert review.previous.distance_km == 100
    assert "24 % de kilomètres en plus à la même date" in review.coach_word
    # La courbe de l'an dernier, elle, va jusqu'au bout.
    assert review.previous_cumulative[-1] == 400

    finished = _review([_run(date(2025, 3, 1), km=124)], [_run(date(2024, 12, 20), km=300)], year=2025)
    assert not finished.in_progress
    assert finished.previous.distance_km == 300


def test_29_fevrier():
    assert same_day_last_year(date(2028, 2, 29)) == date(2027, 2, 28)


def test_conseils_selon_l_annee():
    def titles(review):
        return [item.title for item in review.advice]

    irregular = _review(_weekly(2026, 12), planned_sessions=30, completed_sessions=8, trail=True)
    assert titles(irregular) == ["Cours chaque semaine", "Ajuste tes disponibilités", "Cherche du dénivelé"]
    assert irregular.previous is None

    weeks = _weekly(2026, 49)
    gap = _review(weeks[:20] + weeks[25:], upcoming_races=1)
    assert titles(gap) == ["Évite les longues coupures"]
    assert "5 semaines sans courir vers juin" in gap.advice[0].text

    growth = _review(_weekly(2026, 49, km=15), _weekly(2025, 49, km=10), upcoming_races=1)
    assert titles(growth) == ["Consolide avant d'ajouter"]
    assert titles(_review(_weekly(2026, 49), _weekly(2025, 49), upcoming_races=1)) == ["Garde le même cap"]


def test_moins_de_kilometres_mais_plus_de_relief():
    review = _review(_weekly(2026, 49, dplus=300), _weekly(2025, 49, dplus=200))
    assert review.coach_word.startswith("Autant de kilomètres, mais 50 % de dénivelé en plus")


def test_annee_vide():
    review = _review([])
    assert review.headline.startswith("Pas encore")
    assert review.records == () and review.cumulative[-1] == 0
    assert review.advice


def test_api_bilan_de_saison():
    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.api import season_review as api

    app = create_app()
    from uuid import uuid4

    app.dependency_overrides[api.get_db] = lambda: None
    app.dependency_overrides[api.get_current_athlete_profile_id] = lambda: uuid4()
    original = api.build_review_for, api.available_years, api.altitude_profiles
    try:
        api.build_review_for = lambda db, **kwargs: build_season_review(
            year=kwargs["year"], today=TODAY, runs=[_run(date(2026, 3, 1))], previous_runs=[], races=[]
        )
        api.available_years = lambda db, profile, today: [2026, 2025]
        api.altitude_profiles = lambda db, profile, records: {}
        response = TestClient(app).get("/api/season-review?year=2026")
    finally:
        api.build_review_for, api.available_years, api.altitude_profiles = original
    assert response.status_code == 200
    body = response.json()
    assert body["year"] == 2026 and body["available_years"] == [2026, 2025]
    assert body["records"][0]["day"] == "2026-03-01"
    assert body["records"][0]["profile"] == []


def test_lecture_des_heures_par_sport_et_du_profil():
    from datetime import datetime
    from uuid import uuid4

    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from opencoach.database.base import Base
    from opencoach.database.models import Activity, ActivityDetail, ActivityStream
    from opencoach.database.models.athlete_profile import AthleteProfile
    from opencoach.database.models.user import User
    from opencoach.services.season_review import altitude_profiles, build_review_for

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        for index, (sport, hours) in enumerate((("Trail", 5), ("Run", 3), ("Vélo", 2), ("Yoga", 1))):
            activity = Activity(
                id=uuid4(), athlete_profile_id=profile.id, provider="coros", provider_activity_id=str(index),
                sport_type=sport, name=sport, start_at=datetime(2026, 5, 1 + index, 8), distance_m=20000.0 - index,
                elapsed_time_seconds=hours * 3600, moving_time_seconds=hours * 3600, elevation_gain_m=500.0,
            )
            db.add(activity)
            db.flush()
            if sport == "Trail":
                db.add(ActivityDetail(activity_id=activity.id))
                db.add(ActivityStream(
                    id=uuid4(), activity_id=activity.id, stream_type="altitude", data=[float(i) for i in range(500)]
                ))
        db.commit()
        review = build_review_for(db, athlete_profile_id=profile.id, year=2026, today=TODAY)
        profiles = altitude_profiles(db, profile.id, review.records)
    engine.dispose()
    assert [(item.label, item.minutes) for item in review.sports] == [("Trail", 300), ("Route", 180), ("Vélo", 120), ("Autres", 60)]
    assert list(profiles) == ["coros/0"]
    assert (profiles["coros/0"][0], profiles["coros/0"][-1], len(profiles["coros/0"])) == (0.0, 499.0, 48)
