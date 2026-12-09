"""Bilan de saison : chiffres, régularité, records et conseils."""

from datetime import date, timedelta

from opencoach.coaching.season_review import SeasonRace, SeasonRun, build_season_review

TODAY = date(2026, 12, 9)


def _run(day, km=10.0, dplus=100.0, minutes=60.0, name="Footing"):
    return SeasonRun(day=day, name=name, distance_km=km, elevation_gain_m=dplus, minutes=minutes)


def _weekly(year, weeks, km=10.0, dplus=100.0):
    start = date(year, 1, 5)
    return [_run(start + timedelta(weeks=index), km, dplus) for index in range(weeks)]


def test_chiffres_regularite_et_records():
    runs = _weekly(2026, 40) + [_run(date(2026, 7, 11), km=61.5, dplus=2965, minutes=723, name="Trail des Crêtes")]
    review = build_season_review(
        year=2026,
        today=TODAY,
        runs=runs,
        previous_runs=_weekly(2025, 30),
        races=[SeasonRace(date(2026, 7, 11), "Trail des Crêtes", 61.5, 2965, 723)],
        planned_sessions=20,
        completed_sessions=18,
        upcoming_races=1,
    )
    assert review.totals.count == 41
    assert review.totals.distance_km == 461.5
    assert review.active_weeks == 40
    assert review.longest_streak_weeks == 40
    assert review.records[0].value == "61,5 km"
    assert review.records[0].name == "Trail des Crêtes"
    assert "1 course terminée" in review.headline
    assert "+54 % de volume" in review.headline
    assert any("augmenté de 54 %" in item for item in review.advice)
    assert not any("course objectif" in item for item in review.advice)
    assert sum(month.distance_km for month in review.months) == 461.5


def test_saison_irreguliere_et_seances_non_faites():
    review = build_season_review(
        year=2026,
        today=TODAY,
        runs=_weekly(2026, 12),
        previous_runs=[],
        races=[],
        planned_sessions=20,
        completed_sessions=8,
        trail=True,
    )
    joined = " ".join(review.advice)
    assert "régularité" in joined
    assert "disponibilités" in joined
    assert "dénivelé" in joined
    assert "course objectif" in joined
    assert review.previous is None


def test_saison_vide():
    review = build_season_review(year=2026, today=TODAY, runs=[], previous_runs=[], races=[])
    assert review.headline.startswith("Pas encore")
    assert review.records == ()
    assert review.advice


def test_api_bilan_de_saison():
    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app
    from opencoach.api import season_review as api

    app = create_app()
    from uuid import uuid4

    app.dependency_overrides[api.get_db] = lambda: None
    app.dependency_overrides[api.get_current_athlete_profile_id] = lambda: uuid4()
    original = api.build_review_for, api.available_years
    try:
        api.build_review_for = lambda db, **kwargs: build_season_review(
            year=kwargs["year"], today=TODAY, runs=[_run(date(2026, 3, 1))], previous_runs=[], races=[]
        )
        api.available_years = lambda db, profile, today: [2026, 2025]
        response = TestClient(app).get("/api/season-review?year=2026")
    finally:
        api.build_review_for, api.available_years = original
    assert response.status_code == 200
    body = response.json()
    assert body["year"] == 2026 and body["available_years"] == [2026, 2025]
    assert body["records"][0]["day"] == "2026-03-01"
