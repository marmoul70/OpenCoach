from datetime import date, datetime, timedelta
from uuid import uuid4

from opencoach.coaching.personal_advice import (
    AthleteAdviceContext,
    CheckinSummary,
    EasyPaceReference,
    RaceSummary,
    ShoeSummary,
    WeatherSummary,
    build_personal_advice,
)
from opencoach.coaching.personal_advice_context import summarize_day_weather
from opencoach.models import TrainingSession
from opencoach.weather.models import HourlyWeather, WeatherForecast


TODAY = date(2026, 12, 6)
RACE = RaceSummary(
    name="Trail des Crêtes",
    date=date(2027, 2, 6),
    priority="training",
    distance_km=42,
    elevation_gain_m=1300,
    target_time_minutes=360,
)
SHOES = (
    ShoeSummary(label="Asics Trabuco 14", category="trail", preferred=True),
    ShoeSummary(label="Asics Gel-nimbus 27", category="road", preferred=True),
)


def session(session_type, *, minutes=45, day=date(2026, 12, 7), prescription=None):
    return TrainingSession(
        id=uuid4(),
        date=day,
        type=session_type,
        sport_type="Run",
        title=session_type,
        description="",
        duration_minutes=minutes,
        intensity="moderate",
        prescription=prescription,
    )


def by_category(advice):
    return {item.category: item for item in advice}


def uphill_prescription(repetitions=6):
    return {
        "work_structure": {
            "type": "repeats",
            "intervals": [
                {
                    "repetitions": repetitions,
                    "work_duration": 2,
                    "work_unit": "minutes",
                }
            ],
        }
    }


def test_uphill_session_gives_hill_length_from_vma_and_trail_shoe() -> None:
    advice = by_category(
        build_personal_advice(
            session("uphill_strength", prescription=uphill_prescription()),
            AthleteAdviceContext(vma_kmh=15, next_race=RACE, shoes=SHOES),
            today=TODAY,
        )
    )

    assert "250 à 320 m" in advice["terrain"].message
    assert "1300 m de D+" in advice["race"].message
    assert advice["equipment"].message.startswith("Asics Trabuco 14")


def test_long_run_gives_nutrition_totals_and_race_rehearsal() -> None:
    advice = by_category(
        build_personal_advice(
            session("long_endurance", minutes=150, day=date(2026, 12, 13)),
            AthleteAdviceContext(next_race=RACE, shoes=SHOES),
            today=TODAY,
        )
    )

    nutrition = advice["nutrition"].message
    assert "Sur 2 h 30" in nutrition
    # Premier palier de l'entraînement de l'estomac : 50 g/h sur 2 h.
    assert "90 à 110 g de glucides" in nutrition
    assert "vise 50 g de glucides par heure" in nutrition
    assert "Trail des Crêtes" in nutrition
    assert "Repères par défaut" in nutrition
    assert "finir en gardant de la marge" in advice["race"].message
    assert "Visé : 6 h" not in advice["race"].message
    assert "plan de course" in advice["race"].message


def test_profile_nutrition_values_replace_defaults() -> None:
    advice = by_category(
        build_personal_advice(
            session("long_endurance", minutes=120),
            AthleteAdviceContext(
                carbohydrates_per_hour=80,
                fluids_per_hour=600,
                sodium_per_hour=500,
            ),
            today=TODAY,
        )
    )

    nutrition = advice["nutrition"].message
    assert "120 g de glucides" in nutrition
    assert "Repères par défaut" not in nutrition


def test_short_easy_run_has_no_nutrition_but_road_shoe_and_pace() -> None:
    advice = by_category(
        build_personal_advice(
            session("aerobic_easy"),
            AthleteAdviceContext(
                shoes=SHOES,
                easy_pace=EasyPaceReference(341, 350, 137.5, 6),
            ),
            today=TODAY,
        )
    )

    assert "nutrition" not in advice
    assert advice["equipment"].message.startswith("Asics Gel-nimbus 27")
    assert "5:41 à 5:50/km" in advice["pace"].message


def test_low_energy_today_suggests_swapping_or_cancelling() -> None:
    advice = by_category(
        build_personal_advice(
            session("uphill_strength", prescription=uphill_prescription(6)),
            AthleteAdviceContext(
                latest_checkin=CheckinSummary(
                    date=TODAY,
                    energy_rating=2,
                    pain_wellness_rating=5,
                ),
            ),
            today=TODAY,
        )
    )

    assert advice["form"].message == (
        "Tu as signalé peu d'énergie : inverse la séance avec une plus facile, ou annule-la."
    )


def test_form_advice_ignores_distant_sessions_and_old_checkins() -> None:
    tired = CheckinSummary(date=TODAY, energy_rating=1, pain_wellness_rating=5)
    distant = build_personal_advice(
        session("threshold", day=TODAY + timedelta(days=5)),
        AthleteAdviceContext(latest_checkin=tired),
        today=TODAY,
    )
    stale = build_personal_advice(
        session("threshold", day=TODAY),
        AthleteAdviceContext(
            latest_checkin=CheckinSummary(
                date=TODAY - timedelta(days=4),
                energy_rating=1,
                pain_wellness_rating=5,
            )
        ),
        today=TODAY,
    )

    assert "form" not in by_category(distant)
    assert "form" not in by_category(stale)


def test_illness_recommends_cancelling() -> None:
    advice = by_category(
        build_personal_advice(
            session("aerobic_easy", day=TODAY),
            AthleteAdviceContext(
                latest_checkin=CheckinSummary(
                    date=TODAY,
                    energy_rating=3,
                    pain_wellness_rating=5,
                    illness=True,
                )
            ),
            today=TODAY,
        )
    )

    assert "annule la séance" in advice["form"].message


def test_cold_and_rain_produce_weather_advice() -> None:
    advice = by_category(
        build_personal_advice(
            session("aerobic_easy"),
            AthleteAdviceContext(
                weather=WeatherSummary(
                    min_temperature_c=-2,
                    max_temperature_c=2,
                    max_precipitation_probability=90,
                    total_precipitation_mm=5,
                    max_wind_kmh=10,
                )
            ),
            today=TODAY,
        )
    )

    message = advice["weather"].message
    assert "gants" in message
    assert "Pluie" in message


def test_strength_session_after_40_explains_its_value() -> None:
    advice = by_category(
        build_personal_advice(
            session("strength_lower_body", minutes=15),
            AthleteAdviceContext(age_years=41, shoes=SHOES),
            today=TODAY,
        )
    )

    assert "profile" in advice
    assert "equipment" not in advice
    assert "nutrition" not in advice


def test_rest_day_has_no_advice() -> None:
    assert build_personal_advice(
        session("rest"),
        AthleteAdviceContext(next_race=RACE),
        today=TODAY,
    ) == ()


def test_day_weather_summary_keeps_daytime_hours() -> None:
    target = date(2026, 12, 7)
    hours = tuple(
        HourlyWeather(
            time=datetime(2026, 12, 7, hour),
            temperature=float(hour - 10),
            precipitation_probability=10 * (hour % 3),
            precipitation=0.5 if hour == 12 else 0.0,
            weather_code=0,
            wind_speed=5.0,
        )
        for hour in range(24)
    )

    summary = summarize_day_weather(WeatherForecast(hourly=hours), target)

    assert summary.min_temperature_c == -4
    assert summary.max_temperature_c == 11
    assert summary.total_precipitation_mm == 0.5


def test_easy_session_is_never_swapped_for_an_easier_one() -> None:
    overloaded = by_category(
        build_personal_advice(
            session("aerobic_easy"),
            AthleteAdviceContext(fitness_ctl=40.0, fatigue_atl=58.0),
            today=TODAY,
        )
    )
    assert overloaded["form"].alert is False
    assert "justement ce qu'il faut" in overloaded["form"].message

    tired = by_category(
        build_personal_advice(
            session("aerobic_easy"),
            AthleteAdviceContext(
                latest_checkin=CheckinSummary(date=TODAY, energy_rating=2, pain_wellness_rating=5),
            ),
            today=TODAY,
        )
    )
    assert tired["form"].alert is True
    assert "plus facile" not in tired["form"].message
    assert "annule-la" in tired["form"].message


def test_gut_training_climbs_with_each_long_run_up_to_race_value() -> None:
    def advice(runs: int) -> str:
        return by_category(
            build_personal_advice(
                session("long_endurance", minutes=150, day=date(2026, 12, 13)),
                AthleteAdviceContext(next_race=RACE, fueled_long_runs=runs),
                today=TODAY,
            )
        )["nutrition"].message

    assert "vise 50 g" in advice(0)
    assert "vise 65 g" in advice(2)
    assert "comme le jour de la course" in advice(8)


def test_heat_adds_water_and_salt() -> None:
    from opencoach.coaching.personal_advice import heat_extra

    assert heat_extra(30) == ((300, 400), 300)
    assert heat_extra(20) == ((100, 150), 100)
    assert heat_extra(12) == ((0, 0), 0)
    assert heat_extra(4)[0][0] < 0


def test_load_alone_with_good_watch_and_feeling_is_not_an_alert() -> None:
    from opencoach.coaching.personal_advice import CheckinSummary

    checkin = CheckinSummary(date=TODAY, energy_rating=4, pain_wellness_rating=4, illness=False)
    advice = by_category(
        build_personal_advice(
            session("strength_lower_body", day=TODAY),
            AthleteAdviceContext(
                fitness_ctl=40, fatigue_atl=60, latest_checkin=checkin, coros_recovery_percent=95,
            ),
            today=TODAY,
        )
    )
    assert "encaisse bien" in advice["form"].message
    assert not advice["form"].alert

    low = by_category(
        build_personal_advice(
            session("strength_lower_body", day=TODAY),
            AthleteAdviceContext(
                fitness_ctl=40, fatigue_atl=60, latest_checkin=checkin, coros_recovery_percent=50,
            ),
            today=TODAY,
        )
    )
    assert low["form"].alert
