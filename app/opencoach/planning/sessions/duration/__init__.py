"""Allocation des durées de séances OpenCoach."""

from .allocator import (
    allocate_session_durations,
    lengthen_established_quality,
    make_room_for_long_run,
)
from .models import (
    AllocatedSessionDuration,
)

__all__ = [
    "AllocatedSessionDuration",
    "allocate_session_durations",
    "lengthen_established_quality",
    "make_room_for_long_run",
]
