"""Conversion des courses enregistrées en objectifs de préparation."""

from __future__ import annotations

from opencoach.models import Race
from opencoach.planning.readiness.race_readiness import (
    RaceReadinessGoal,
)


def build_race_readiness_goals(
    *,
    primary_race: Race | None,
    training_races: tuple[Race, ...],
) -> tuple[RaceReadinessGoal, ...]:
    """Toutes les courses planifiées, objectif compris."""

    races: list[Race] = []
    if primary_race is not None:
        races.append(primary_race)
    races.extend(training_races)

    goals: dict[str, RaceReadinessGoal] = {}
    for race in races:
        if race.status != "planned" or not race.distance_km:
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
        )

    return tuple(sorted(goals.values(), key=lambda goal: goal.race_date))
