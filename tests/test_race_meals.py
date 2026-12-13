from datetime import date, datetime, time, timedelta

import pytest

from opencoach.planning.race_meals import RaceMealsInput, build_race_meals

DAY = date(2027, 5, 7)


def _menu(start=None, minutes=360, weight=70.0):
    return build_race_meals(RaceMealsInput(
        race_date=DAY, start_time=start, weight_kg=weight, duration_minutes=minutes,
    ))


def _times(day):
    return [(meal.at.strftime("%H:%M"), meal.title) for meal in day.meals]


def test_one_pm_start_has_pasta_at_nine_and_fruit_at_noon():
    menu = _menu(time(13, 0))
    assert _times(menu.days[-1]) == [("09:00", "Pâtes d'avant course"), ("12:00", "Le fruit d'avant départ")]
    assert [day.label for day in menu.days] == ["Avant-veille", "Veille", "Jour de la course"]
    assert menu.days[1].meals[-1].title == "Poulet, riz et carottes"
    assert menu.summary == "Départ à 13 h : dernier repas à 9 h, puis un fruit à 12 h."


def test_morning_start_and_unknown_hour_use_breakfast_three_hours_before():
    for start in (time(8, 0), None):
        assert _times(_menu(start).days[-1])[0] == ("05:00", "Petit-déjeuner de course")
    assert _menu(None).start_assumed


def test_evening_start_keeps_lunch_then_light_meal():
    titles = _times(_menu(time(19, 0)).days[-1])
    assert titles == [
        ("08:30", "Petit-déjeuner léger"), ("12:30", "Pâtes d'avant course"),
        ("16:00", "Repas léger"), ("18:00", "Le fruit d'avant départ"),
    ]


def test_midnight_start_puts_everything_on_the_eve():
    menu = _menu(time(0, 0))
    assert [day.label for day in menu.days] == ["Avant-veille", "Veille"]
    assert _times(menu.days[-1])[-2:] == [("20:00", "Poulet, riz et carottes"), ("23:00", "Le fruit d'avant départ")]
    assert "à 20 h la veille" in menu.summary


def test_short_race_has_normal_portions_and_no_loading_day():
    short, long = _menu(time(10, 0), minutes=45), _menu(time(10, 0))
    assert [day.label for day in short.days] == ["Veille", "Jour de la course"]
    assert "80 g de pâtes" in short.days[0].meals[1].foods[0]
    assert "120 g de pâtes" in long.days[1].meals[1].foods[0]


def test_portions_follow_weight_and_missing_weight_is_said():
    assert "90 g de pâtes" in _menu(time(13, 0), weight=52).days[1].meals[1].foods[0]
    assert _menu(weight=None).weight_assumed


@pytest.mark.parametrize("minutes", range(0, 24 * 60, 15))
def test_every_start_hour_gives_a_usable_menu(minutes):
    start = datetime.combine(DAY, time(minutes // 60, minutes % 60))
    menu = _menu(start.time())
    meals = [meal for day in menu.days for meal in day.meals]
    assert meals == sorted(meals, key=lambda meal: meal.at)
    last = [meal for meal in meals if meal.last_meal]
    assert len(last) == 1
    assert timedelta(hours=2, minutes=30) <= start - last[0].at <= timedelta(hours=9)
    gaps = [b.at - a.at for a, b in zip(meals, meals[1:], strict=False) if a.at.date() == b.at.date()]
    assert min(gaps) >= timedelta(hours=1, minutes=30)
    assert len({meal.at for meal in meals}) == len(meals)
