"""Comparaison d'une course avec son édition précédente."""

from datetime import timedelta
from uuid import UUID

from fastapi import APIRouter, Depends

from opencoach.api.race_answers import PreviousEditionAnswer
from opencoach.api.race_courses import load_race
from opencoach.api.races import get_activity_repository, get_race_repository
from opencoach.authentication.dependencies import get_current_athlete_profile_id
from opencoach.database.repositories import SqlActivityRepository, SqlRaceRepository
from opencoach.models import Race
from opencoach.planning.race_editions import (
    EditionRace,
    compare_editions,
    find_previous_edition,
)
from opencoach.races.result_service import RaceResultService

router = APIRouter(prefix="/api/races", tags=["races"])

# Éditions recherchées sur six ans.
_LOOKBACK_DAYS = 6 * 366


def _edition(race: Race, time_minutes: float | None) -> EditionRace:
    return EditionRace(
        id=race.id,
        name=race.name,
        date=race.date,
        status=str(race.status),
        distance_km=race.distance_km,
        elevation_gain_m=race.elevation_gain_m,
        target_time_minutes=race.target_time_minutes,
        time_minutes=time_minutes,
        ranking=race.ranking,
    )


@router.get("/{race_id}/previous-edition")
def get_previous_edition(
    race_id: UUID,
    athlete_profile_id: UUID = Depends(get_current_athlete_profile_id),
    repository: SqlRaceRepository = Depends(get_race_repository),
    activity_repository: SqlActivityRepository = Depends(get_activity_repository),
) -> PreviousEditionAnswer:
    """Édition précédente (temps, classement) et comparaison avec celle-ci."""

    race = load_race(repository, athlete_profile_id, race_id)
    results = RaceResultService(activity_repository)

    def time_of(item: Race) -> float | None:
        if item.status not in {"completed", "abandoned"}:
            return None
        return results.calculate(athlete_profile_id, item).duration_minutes or None

    earlier = repository.list_races_between(
        athlete_profile_id,
        race.date - timedelta(days=_LOOKBACK_DAYS),
        race.date - timedelta(days=1),
    )
    previous = find_previous_edition(
        _edition(race, None),
        [_edition(item, None) for item in earlier],
    )
    if previous is None:
        return {"previous": None, "lines": []}
    previous_race = next(item for item in earlier if item.id == previous.id)
    comparison = compare_editions(
        _edition(race, time_of(race)),
        _edition(previous_race, time_of(previous_race)),
    )
    edition = comparison.previous
    return {
        "previous": {
            "id": str(edition.id),
            "name": edition.name,
            "date": edition.date.isoformat(),
            "status": edition.status,
            "time_minutes": edition.time_minutes,
            "ranking": edition.ranking,
            "distance_km": edition.distance_km,
            "elevation_gain_m": edition.elevation_gain_m,
        },
        "lines": list(comparison.lines),
    }
