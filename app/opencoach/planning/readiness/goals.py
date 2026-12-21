"""Conversion des courses enregistrées en objectifs de préparation."""

from __future__ import annotations

from collections.abc import Callable

from opencoach.models import Race
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
)


_KEPT_STATUSES = frozenset({"planned", "completed"})


def build_race_readiness_goals(
    *,
    primary_race: Race | None,
    training_races: tuple[Race, ...],
    expected_minutes: Callable[[Race], float | None] | None = None,
) -> tuple[RaceReadinessGoal, ...]:
    """Toutes les courses planifiées, objectif compris."""

    races: list[Race] = []
    if primary_race is not None:
        races.append(primary_race)
    races.extend(training_races)

    goals: dict[str, RaceReadinessGoal] = {}
    for race in races:
        # Les courses déjà courues restent utiles : la semaine qui
        # suit une course est allégée.
        if race.status not in _KEPT_STATUSES or not race.distance_km:
            continue
        race_id = str(race.id) if race.id is not None else f"{race.date}-{race.name}"
        goals[race_id] = RaceReadinessGoal(
            race_id=race_id,
            name=race.name,
            race_date=race.date,
            distance_km=race.distance_km,
            elevation_gain_m=race.elevation_gain_m,
            target_time_minutes=(
                float(race.target_time_minutes)
                if race.target_time_minutes
                else None
            ),
            primary=race.priority == "primary",
            role=getattr(race, "race_role", None),
            expected_minutes=(
                expected_minutes(race) if expected_minutes is not None else None
            ),
        )

    return tuple(sorted(goals.values(), key=lambda goal: goal.race_date))
