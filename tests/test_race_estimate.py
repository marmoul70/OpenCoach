"""Temps de course estimé d'après l'historique (valeurs inventées)."""

from datetime import date, timedelta

import pytest

from opencoach.planning.race_estimate import PastEffort, estimate_race, long_run_speed

TODAY = date(2026, 6, 1)


def effort(days_ago: int, km: float, gain: float, minutes: float) -> PastEffort:
    return PastEffort(TODAY - timedelta(days=days_ago), km, gain, minutes)


def estimate(efforts=(), km=40.0, gain=1000.0, vma=15.0):
    return estimate_race(
        distance_km=km, elevation_gain_m=gain, as_of=TODAY,
        efforts=efforts, vma_kmh=vma, experience="intermediate",
    )


HARD = (effort(30, 30, 900, 210), effort(60, 28, 800, 195), effort(90, 32, 1000, 230))


def test_without_history_the_vma_is_used() -> None:
    result = estimate()
    assert result.uses_vma and not result.efforts
    assert result.low_minutes == pytest.approx(50 / (15 * 0.55) * 60)


def test_three_efforts_are_enough_without_vma() -> None:
    result = estimate(HARD)
    assert not result.uses_vma and len(result.efforts) == 3
    assert estimate(HARD, vma=None) == result
    assert result.high_minutes < estimate().low_minutes


def test_easy_outings_do_not_slow_the_estimate() -> None:
    easy = tuple(effort(day, 30, 900, 290) for day in (5, 12, 19, 26))
    assert estimate(HARD + easy).middle_minutes == pytest.approx(estimate(HARD).middle_minutes)


def test_one_effort_is_blended_with_the_vma() -> None:
    result = estimate(HARD[:1])
    assert result.uses_vma and len(result.efforts) == 1
    assert estimate(HARD).low_minutes < result.low_minutes < estimate().low_minutes


def test_future_old_short_and_flat_outings_are_ignored() -> None:
    ignored = (
        effort(-1, 30, 900, 100), effort(400, 30, 900, 100),
        effort(10, 12, 300, 80), effort(10, 30, 50, 140),
        effort(10, 60, 1500, 100),  # GPS faux
    )
    assert not estimate(ignored).efforts


def test_short_recent_outings_widen_the_range() -> None:
    old = tuple(effort(200 + i, 30, 900, 210) for i in range(3))
    fresh = old + (effort(10, 31, 900, 260),)
    assert estimate(old).endurance_to_build
    assert not estimate(fresh).endurance_to_build
    assert estimate(old).high_minutes > estimate(fresh).high_minutes
    assert estimate(old).low_minutes == estimate(fresh).low_minutes


def test_road_race_uses_flat_outings_only() -> None:
    road = tuple(effort(10 * i + 5, 18, 80, 85) for i in range(3))
    result = estimate(HARD + road, km=21.1, gain=60)
    assert {item.distance_km for item in result.efforts} == {18}


def test_longer_race_takes_longer() -> None:
    values = [estimate(HARD, km=km, gain=km * 30).middle_minutes for km in (20, 30, 40, 50)]
    assert values == sorted(values)


def test_long_run_speed_is_the_recent_median() -> None:
    runs = (effort(10, 18, 200, 120), effort(20, 20, 0, 120), effort(30, 22, 0, 120), effort(5, 10, 0, 40))
    assert long_run_speed(runs, as_of=TODAY) == pytest.approx(10.0)
    assert long_run_speed(runs[:2], as_of=TODAY) is None
