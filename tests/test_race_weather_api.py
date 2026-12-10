from datetime import date, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.models.race import Race as RaceModel
from opencoach.database.session import get_db

from test_race_course import _gpx
from test_race_course_api import _setup


def _set_race_date(app, race_id, days):
    database = app.dependency_overrides[get_db]
    session: Session = next(database())
    race = session.get(RaceModel, race_id)
    race.date = date.today() + timedelta(days=days)
    session.commit()


def test_weather_waits_for_forecast_horizon_then_uses_gpx_start(monkeypatch):
    app, (profile_id, other_id), (race_id, _) = _setup()
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: profile_id
    client = TestClient(app)

    # Course dans 60 jours : trop tôt, météo habituelle de la période.
    monkeypatch.setattr("opencoach.api.race_weather.geocode", lambda name: None)
    payload = client.get(f"/api/races/{race_id}/weather").json()
    assert payload["status"] == "too_early" and payload["days_until"] == 60
    assert "climate" not in payload

    monkeypatch.setattr("opencoach.api.race_weather.geocode", lambda name: (45.87, 3.04))
    monkeypatch.setattr(
        "opencoach.api.race_weather.race_climate",
        lambda **kwargs: {
            "period": "mi-mars", "years": 5, "temperature_min_c": 2, "temperature_max_c": 12,
            "coldest_c": -3, "hottest_c": 19, "rain_day_share": 0.4, "wind_max_kmh": 22,
        },
    )
    payload = client.get(f"/api/races/{race_id}/weather").json()
    assert payload["status"] == "too_early"
    assert payload["climate_lines"][0].startswith("Mi-mars, sur les 5 dernières années : 2 à 12 °C")

    calls = {}

    def fake_forecast(*, latitude, longitude, race_date, duration_minutes, start_time=None):
        calls.update(latitude=latitude, longitude=longitude, duration=duration_minutes, start=start_time)
        return {
            "temperature_c": 26.0, "temperature_min_c": 20.0, "temperature_max_c": 29.0,
            "apparent_temperature_c": 27.0, "humidity_percent": 50.0, "precipitation_mm": 0.0,
            "precipitation_probability": 5, "wind_speed_kmh": 10.0, "wind_direction_deg": 90,
            "weather_code": 0, "start_time": "08:00", "end_time": "09:30",
        }

    monkeypatch.setattr("opencoach.api.race_weather.race_forecast", fake_forecast)
    monkeypatch.setattr("opencoach.api.race_weather.geocode", lambda name: (45.87, 3.04))
    _set_race_date(app, race_id, 5)

    # Sans GPX : lieu de la course géocodé.
    payload = client.get(f"/api/races/{race_id}/weather").json()
    assert payload["status"] == "ok" and payload["location"] == "location"
    assert calls["latitude"] == 45.87 and calls["duration"] == 90
    assert calls["start"] is None and payload["start_time_known"] is False
    assert payload["fluids_per_hour_ml"] is not None
    assert payload["advice"][0].startswith("Chaleur jusqu'à 29 °C")

    # Avec GPX : départ de la trace.
    client.put(f"/api/races/{race_id}/course", content=_gpx(), headers={"content-type": "application/gpx+xml"})
    payload = client.get(f"/api/races/{race_id}/weather").json()
    assert payload["location"] == "gpx"
    assert calls["latitude"] != 45.87

    # Course d'un autre athlète : introuvable.
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: other_id
    assert client.get(f"/api/races/{race_id}/weather").status_code == 404
