"""Répétitions retrouvées dans les tours de la montre.

Une séance envoyée à la montre donne un tour par étape : échauffement,
travail, repos, travail… Retrouver cette suite évite de prendre un
échauffement de 10 min pour une répétition de 10 min.
"""

from __future__ import annotations

from opencoach.models import ActivityDetail, ActivityInterval

from .interval_prescription import IntervalSetPrescription

_WORK_TOLERANCE = 0.04
_WORK_TOLERANCE_SECONDS = 6
_RECOVERY_TOLERANCE = 0.2
_RECOVERY_TOLERANCE_SECONDS = 10


def lap_seconds(lap: ActivityInterval) -> float:
    if lap.moving_time_seconds is not None:
        return float(lap.moving_time_seconds)
    if lap.elapsed_time_seconds is not None:
        return float(lap.elapsed_time_seconds)
    return float(lap.end_time_seconds - lap.start_time_seconds)


def align_laps(
    detail: ActivityDetail,
    interval_sets: tuple[IntervalSetPrescription, ...],
) -> tuple[ActivityInterval, ...]:
    """Tours de travail, dans l'ordre ; vide si la suite prévue est absente.

    Une séance écourtée rend les répétitions faites, deux au minimum.
    """

    steps = [item for item in interval_sets for _ in range(item.repetitions)]
    laps = detail.intervals
    best: tuple[ActivityInterval, ...] = ()
    if len(steps) < 2:
        return best
    for start in range(len(laps)):
        found = _follow(laps, start, steps)
        if len(found) > len(best):
            best = found
    return best if len(best) >= 2 else ()


def _follow(
    laps: tuple[ActivityInterval, ...],
    start: int,
    steps: list[IntervalSetPrescription],
) -> tuple[ActivityInterval, ...]:
    found: list[ActivityInterval] = []
    position = start
    for step in steps:
        if position >= len(laps) or not _is_work(laps[position], step):
            break
        found.append(laps[position])
        rest = step.recovery_duration_seconds
        position += 1
        if rest is None:
            # Repos libre ou en distance : un tour, quelle que soit sa durée.
            position += 1
            continue
        if position >= len(laps) or not _close(
            lap_seconds(laps[position]),
            rest,
            max(_RECOVERY_TOLERANCE_SECONDS, rest * _RECOVERY_TOLERANCE),
        ):
            break
        position += 1
    return tuple(found)


def _is_work(lap: ActivityInterval, step: IntervalSetPrescription) -> bool:
    if step.work_distance_m is not None:
        return lap.distance_m is not None and _close(
            lap.distance_m,
            step.work_distance_m,
            max(10.0, step.work_distance_m * _WORK_TOLERANCE),
        )
    if step.work_duration_seconds is None:
        return False
    return _close(
        lap_seconds(lap),
        step.work_duration_seconds,
        max(_WORK_TOLERANCE_SECONDS, step.work_duration_seconds * _WORK_TOLERANCE),
    )


def _close(actual: float, expected: float, margin: float) -> bool:
    return abs(actual - expected) <= margin
