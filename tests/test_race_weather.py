"""Météo du jour J et consignes associées."""

from datetime import date

from opencoach.weather.race_weather import (
    geocode,
    heat_factor,
    race_forecast,
    race_weather_advice,
)

RACE_DAY = date(2026, 12, 20)


def _payload(temperatures, rain=0.0, wind=10.0, humidity=60.0, probability=10):
    hours = [f"2026-12-20T{hour:02d}:00" for hour in range(24)]
    return {
        "hourly": {
            "time": hours,
            "temperature_2m": temperatures,
            "apparent_temperature": [t - 2 for t in temperatures],
            "relative_humidity_2m": [humidity] * 24,
            "precipitation": [rain] * 24,
            "precipitation_probability": [probability] * 24,
            "weather_code": [3] * 24,
            "wind_speed_10m": [wind] * 24,
            "wind_direction_10m": [270] * 24,
        }
    }


def test_forecast_covers_race_hours_in_local_time():
    temperatures = [float(hour) for hour in range(24)]  # 8 h = 8 °C, 11 h = 11 °C
    calls = []

    def fetch(url, params):
        calls.append(params)
        return _payload(temperatures, probability=70)

    weather = race_forecast(latitude=45.9, longitude=3.05, race_date=RACE_DAY, duration_minutes=200, fetch=fetch)

    assert calls[0]["timezone"] == "auto"
    assert (weather["start_time"], weather["end_time"]) == ("08:00", "11:20")
    assert weather["temperature_min_c"] == 8.0
    assert weather["temperature_max_c"] == 11.0
    assert weather["precipitation_probability"] == 70


def test_heat_raises_fluids_and_cold_rain_wind_add_gear():
    hot = race_weather_advice(
        {"temperature_max_c": 29, "temperature_min_c": 18, "humidity_percent": 75},
        usual_fluids_per_hour_ml=600,
    )
    assert hot.fluids_per_hour_ml == 950  # 600 × 1,6 → 960, arrondi à 50
    assert "au lieu de 600" in hot.lines[0]
    assert any("Casquette" in line for line in hot.lines)

    cold = race_weather_advice(
        {"temperature_max_c": 6, "temperature_min_c": 1, "precipitation_mm": 3, "wind_speed_kmh": 40},
        usual_fluids_per_hour_ml=None,
    )
    assert cold.fluids_per_hour_ml is None
    text = " ".join(cold.lines)
    assert "gants" in text and "imperméable" in text and "coupe-vent" in text

    mild = race_weather_advice({"temperature_max_c": 14, "temperature_min_c": 9}, usual_fluids_per_hour_ml=500)
    assert mild.lines == ("Conditions clémentes : garde ton hydratation et ta tenue habituelles.",)


def test_heat_factor_thresholds():
    assert heat_factor(None, None) == 1.0
    assert heat_factor(15, 90) == 1.0
    assert heat_factor(18, 50) == 1.15
    assert round(heat_factor(24, 80), 2) == 1.4


def test_geocode_first_result():
    assert geocode("Montclair", fetch=lambda url, params: {"results": [{"latitude": 45.87, "longitude": 3.04}]}) == (45.87, 3.04)
    assert geocode("Nulle part", fetch=lambda url, params: {}) is None
    assert geocode("  ", fetch=lambda url, params: {"results": []}) is None


def test_forecast_uses_race_start_time():
    from datetime import time

    temperatures = [float(hour) for hour in range(24)]
    weather = race_forecast(
        latitude=45.9, longitude=3.05, race_date=RACE_DAY, duration_minutes=120,
        start_time=time(6, 30), fetch=lambda url, params: _payload(temperatures),
    )
    assert (weather["start_time"], weather["end_time"]) == ("06:30", "08:30")
    assert weather["temperature_min_c"] == 6.0 and weather["temperature_max_c"] == 8.0


def test_forecast_is_cached_for_an_hour(monkeypatch):
    from opencoach.weather import race_weather as module

    module.clear_cache()
    calls = []

    def fake_get(url, params):
        calls.append(params)
        return _payload([20.0] * 24)

    monkeypatch.setattr(module, "_http_get", fake_get)
    for _ in range(2):
        weather = race_forecast(latitude=45.9, longitude=3.05, race_date=RACE_DAY, duration_minutes=120)
    assert weather["temperature_max_c"] == 20.0 and len(calls) == 1
    module.clear_cache()


def test_heat_adjusted_fluids():
    from opencoach.weather.race_weather import heat_adjusted_fluids

    assert heat_adjusted_fluids({"temperature_max_c": 12}, 500) is None
    assert heat_adjusted_fluids({"temperature_max_c": 24, "humidity_percent": 50}, 500) == 650
    assert heat_adjusted_fluids({"temperature_max_c": 30, "humidity_percent": 80}, 800) == 1000
    assert heat_adjusted_fluids(None, 500) is None


def test_race_day_heat_majore_l_eau_du_parcours(monkeypatch):
    from datetime import timedelta

    from opencoach.api.race_courses import race_day_heat
    from opencoach.models import Race
    from opencoach.planning.race_course import CoursePoint
    from opencoach.weather import race_weather as module

    monkeypatch.setattr(module, "race_forecast", lambda **kwargs: {"temperature_max_c": 26.0, "humidity_percent": 40})
    today = date(2027, 6, 1)
    point = CoursePoint(latitude=45.9, longitude=3.05, elevation_m=500.0, distance_m=0.0)
    race = Race(id=None, date=today + timedelta(days=5), name="Trail", location="Montclair",
                race_type="trail", priority="primary", distance_km=20)

    assert race_day_heat(race, [point], duration_minutes=150, usual_fluids_per_hour_ml=500, today=today) == (650, 26.0)
    # Trop tôt pour les prévisions, ou course passée : quantités habituelles.
    far = Race(**{**race.__dict__, "date": today + timedelta(days=30)})
    assert race_day_heat(far, [point], duration_minutes=150, usual_fluids_per_hour_ml=500, today=today) == (None, None)
