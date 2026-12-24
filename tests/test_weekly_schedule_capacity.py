
import pytest

from opencoach.planning.weekly.schedule_capacity import (
    DayScheduleCapacity,
)
from opencoach.planning.weekly.schedule_types import (
    Weekday,
)


def test_capacity_without_limit_accepts_any_duration() -> None:
    capacity = DayScheduleCapacity(
        day=Weekday.MONDAY,
    )

    assert capacity.can_fit(
        minimum_duration_minutes=180,
    )


def test_capacity_accepts_duration_equal_to_limit() -> None:
    capacity = DayScheduleCapacity(
        day=Weekday.MONDAY,
        max_duration_minutes=60,
    )

    assert capacity.can_fit(
        minimum_duration_minutes=60,
    )


def test_capacity_rejects_duration_above_limit() -> None:
    capacity = DayScheduleCapacity(
        day=Weekday.MONDAY,
        max_duration_minutes=45,
    )

    assert (
        capacity.can_fit(
            minimum_duration_minutes=60,
        )
        is False
    )


def test_invalid_duration_is_rejected() -> None:
    with pytest.raises(
        ValueError,
        match="strictement positive",
    ):
        DayScheduleCapacity(
            day=Weekday.MONDAY,
            max_duration_minutes=0,
        )
