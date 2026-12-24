from datetime import date, datetime, timedelta
from uuid import uuid4

from fastapi.testclient import (
    TestClient,
)

from opencoach.api.app import (
    create_app,
)
from opencoach.api.intervals import (
    get_current_athlete_profile_id,
)
from opencoach.api.races import (
    get_activity_repository,
    get_race_repository,
)
from opencoach.api.coaching.dependencies import (
    get_current_week_planning_service,
)
from opencoach.models import Activity, Race


TODAY = date(
    2027,
    7,
    10,
)


class FakeRaceRepository:
    def __init__(
        self,
    ) -> None:
        self.races = []
        self.saved = []
        self.deleted = []

    def save_race(
        self,
        athlete_profile_id,
        race,
    ):
        if race.id is None:
            race.id = uuid4()

        self.saved.append(
            (
                athlete_profile_id,
                race,
            )
        )

        existing_index = next(
            (
                index
                for index, item
                in enumerate(
                    self.races
                )
                if item.id == race.id
            ),
            None,
        )

        if existing_index is None:
            self.races.append(
                race
            )
        else:
            self.races[
                existing_index
            ] = race

        return race

    def get_race(
        self,
        athlete_profile_id,
        race_id,
    ):
        del athlete_profile_id

        return next(
            (
                race
                for race in self.races
                if race.id == race_id
            ),
            None,
        )

    def delete_race(
        self,
        athlete_profile_id,
        race_id,
    ):
        self.deleted.append(
            (
                athlete_profile_id,
                race_id,
            )
        )

        for race in self.races:
            if race.id == race_id:
                self.races.remove(
                    race
                )
                return

        from opencoach.database.repositories import (
            RaceRepositoryError,
        )

        raise RaceRepositoryError(
            "Course introuvable."
        )

    def list_races_between(
        self,
        athlete_profile_id,
        start_date,
        end_date,
    ):
        del athlete_profile_id

        return [
            race
            for race in self.races
            if (
                start_date
                <= race.date
                <= end_date
            )
        ]
    def link_activity(
        self,
        athlete_profile_id,
        race_id,
        activity_id,
    ):
        del athlete_profile_id

        race = self.get_race(
            None,
            race_id,
        )

        if race is None:
            from opencoach.database.repositories import (
                RaceRepositoryError,
            )

            raise RaceRepositoryError(
                "Course introuvable."
            )

        race.activity_id = activity_id

        return race

    def list_candidate_activities_for_date(
        self,
        athlete_profile_id,
        race_date,
    ):
        del athlete_profile_id
        del race_date

        return getattr(
            self,
            "activities",
            [],
        )

class FakeCurrentWeekPlanningService:
    def __init__(
        self,
    ) -> None:
        self.calls = []

    def refresh(
        self,
        **kwargs,
    ):
        self.calls.append(
            kwargs
        )

        return object()


class FakeActivityRepository:
    def __init__(
        self,
    ) -> None:
        self.activities = {}

    def get_activity(
        self,
        athlete_profile_id,
        activity_id,
    ):
        del athlete_profile_id

        return self.activities.get(
            activity_id
        )

def create_race(
    *,
    race_id=None,
    name="Ultra objectif",
    priority="primary",
) -> Race:
    return Race(
        id=(
            race_id
            or uuid4()
        ),
        date=TODAY,
        name=name,
        location="Jura",
        race_type="trail",
        priority=priority,
        distance_km=65.0,
        elevation_gain_m=3100.0,
        target_time_minutes=600,
        status="planned",
    )


def create_client(
    repository,
    activity_repository=None,
    planning_service=None,
):
    app = create_app()

    profile_id = uuid4()

    if activity_repository is None:
        activity_repository = (
            FakeActivityRepository()
        )

    if planning_service is None:
        planning_service = (
            FakeCurrentWeekPlanningService()
        )

    app.dependency_overrides[
        get_current_athlete_profile_id
    ] = lambda: profile_id

    app.dependency_overrides[
        get_race_repository
    ] = lambda: repository

    app.dependency_overrides[
        get_activity_repository
    ] = lambda: activity_repository

    app.dependency_overrides[
        get_current_week_planning_service
    ] = lambda: planning_service

    return (
        TestClient(
            app
        ),
        profile_id,
    )


def test_races_api_lists_races() -> None:
    repository = FakeRaceRepository()

    repository.races = [
        create_race(
            name="Préparation",
            priority="training",
        ),
        create_race(),
    ]

    client, _ = create_client(
        repository
    )

    response = client.get(
        (
            "/api/races"
            "?start=2027-01-01"
            "&end=2027-12-31"
        )
    )

    assert response.status_code == 200

    payload = response.json()

    assert len(payload) == 2

    assert (
        payload[0]["name"]
        == "Préparation"
    )

    assert (
        payload[1]["priority"]
        == "primary"
    )


def test_races_api_gets_race() -> None:
    repository = FakeRaceRepository()

    race = create_race()

    repository.races = [
        race
    ]

    client, _ = create_client(
        repository
    )

    response = client.get(
        f"/api/races/{race.id}"
    )

    assert response.status_code == 200

    payload = response.json()

    assert payload["id"] == str(
        race.id
    )

    assert payload["name"] == (
        "Ultra objectif"
    )

    assert payload["priority"] == (
        "primary"
    )


def test_races_api_returns_404_for_unknown_race() -> None:
    repository = FakeRaceRepository()

    client, _ = create_client(
        repository
    )

    response = client.get(
        f"/api/races/{uuid4()}"
    )

    assert response.status_code == 404

    assert response.json() == {
        "detail":
            "Course introuvable."
    }


def test_races_api_creates_race() -> None:
    repository = FakeRaceRepository()

    client, profile_id = create_client(
        repository
    )

    response = client.post(
        "/api/races",
        json={
            "date": "2027-07-10",
            "name": "Ultra objectif",
            "location": "Jura",
            "race_type": "trail",
            "priority": "primary",
            "distance_km": 65.0,
            "elevation_gain_m": 3100.0,
            "target_time_minutes": 600,
            "status": "planned",
        },
    )

    assert response.status_code == 201

    payload = response.json()

    assert payload["name"] == (
        "Ultra objectif"
    )

    assert payload["priority"] == (
        "primary"
    )

    assert len(
        repository.saved
    ) == 1

    assert (
        repository.saved[0][0]
        == profile_id
    )


class InsufficientPreparationPlanningService:
    def refresh(
        self,
        **kwargs,
    ):
        del kwargs

        from opencoach.planning.trajectory.coaching_phase_allocation import (
            InsufficientPreparationTimeError,
        )

        raise InsufficientPreparationTimeError(
            "Le délai disponible est insuffisant."
        )


def test_races_api_keeps_race_when_preparation_is_too_short() -> None:
    repository = FakeRaceRepository()

    client, profile_id = create_client(
        repository,
        planning_service=(
            InsufficientPreparationPlanningService()
        ),
    )

    response = client.post(
        "/api/races",
        json={
            "date": "2027-07-10",
            "name": "Ultra trop proche",
            "location": "Jura",
            "race_type": "trail",
            "priority": "primary",
            "distance_km": 65.0,
            "elevation_gain_m": 3100.0,
            "status": "planned",
        },
    )

    assert response.status_code == 201

    payload = response.json()

    assert payload["name"] == "Ultra trop proche"
    assert payload["planning_warning"] == (
        "Cette course est trop proche pour suivre le rythme "
        "de progression prévu. Elle est bien enregistrée, "
        "mais le planning n'a pas pu être recalculé."
    )
    assert len(repository.saved) == 1
    assert repository.saved[0][0] == profile_id
    assert len(repository.races) == 1
    assert repository.races[0].name == "Ultra trop proche"


def test_races_api_warns_for_short_horizon_without_planner_exception() -> None:
    repository = FakeRaceRepository()
    planning_service = FakeCurrentWeekPlanningService()

    client, profile_id = create_client(
        repository,
        planning_service=planning_service,
    )

    response = client.post(
        "/api/races",
        json={
            "date": (date.today() + timedelta(days=30)).isoformat(),
            "name": "Trail trop proche",
            "location": "Montagne",
            "race_type": "trail",
            "priority": "primary",
            "distance_km": 50.0,
            "elevation_gain_m": 2000.0,
            "status": "planned",
        },
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["planning_warning"] is not None
    assert "trop proche" in payload["planning_warning"]
    assert len(repository.saved) == 1
    assert repository.saved[0][0] == profile_id
    assert planning_service.calls == []


def test_races_api_updates_race() -> None:
    repository = FakeRaceRepository()

    race = create_race()

    repository.races = [
        race
    ]

    client, _ = create_client(
        repository
    )

    response = client.put(
        f"/api/races/{race.id}",
        json={
            "date": "2027-07-10",
            "name": "Ultra objectif modifié",
            "location": "Jura",
            "race_type": "ultra",
            "priority": "primary",
            "distance_km": 70.0,
            "elevation_gain_m": 3500.0,
            "target_time_minutes": 660,
            "status": "planned",
            "notes": "Nouvel objectif.",
        },
    )

    assert response.status_code == 200

    payload = response.json()

    assert payload["name"] == (
        "Ultra objectif modifié"
    )

    assert payload["distance_km"] == (
        70.0
    )

    assert payload["notes"] == (
        "Nouvel objectif."
    )


def test_races_api_deletes_race() -> None:
    repository = FakeRaceRepository()

    race = create_race()

    repository.races = [
        race
    ]

    client, profile_id = create_client(
        repository
    )

    response = client.delete(
        f"/api/races/{race.id}"
    )

    assert response.status_code == 204

    assert repository.deleted == [
        (
            profile_id,
            race.id,
        )
    ]


def test_races_api_rejects_invalid_priority() -> None:
    repository = FakeRaceRepository()

    client, _ = create_client(
        repository
    )

    response = client.post(
        "/api/races",
        json={
            "date": "2027-07-10",
            "name": "Ultra",
            "location": "Jura",
            "race_type": "trail",
            "priority": "super-important",
            "distance_km": 65.0,
        },
    )

    assert response.status_code == 422


def test_races_api_rejects_partial_date_range() -> None:
    repository = FakeRaceRepository()

    client, _ = create_client(
        repository
    )

    response = client.get(
        "/api/races?start=2027-01-01"
    )

    assert response.status_code == 422


def test_races_api_rejects_invalid_date_range() -> None:
    repository = FakeRaceRepository()

    client, _ = create_client(
        repository
    )

    response = client.get(
        (
            "/api/races"
            "?start=2027-12-31"
            "&end=2027-01-01"
        )
    )

    assert response.status_code == 422


def test_races_api_rejects_result_for_non_participant() -> None:
    repository = FakeRaceRepository()

    client, _ = create_client(
        repository
    )

    response = client.post(
        "/api/races",
        json={
            "date": "2027-07-10",
            "name": "Ultra",
            "location": "Jura",
            "race_type": "trail",
            "priority": "training",
            "distance_km": 65.0,
            "status":
                "not_participated",
            "actual_distance_km":
                12.0,
        },
    )

    assert response.status_code == 422
def test_races_api_links_activity() -> None:
    repository = FakeRaceRepository()

    race = create_race()

    repository.races = [
        race
    ]

    client, _ = create_client(
        repository
    )

    activity_id = uuid4()

    response = client.patch(
        f"/api/races/{race.id}/activity",
        json={
            "activity_id":
                str(activity_id),
        },
    )

    assert response.status_code == 200

    assert (
        response.json()["activity_id"]
        == str(activity_id)
    )
def test_races_api_unlinks_activity() -> None:
    repository = FakeRaceRepository()

    race = create_race()
    race.activity_id = uuid4()

    repository.races = [
        race
    ]

    client, _ = create_client(
        repository
    )

    response = client.patch(
        f"/api/races/{race.id}/activity",
        json={
            "activity_id": None,
        },
    )

    assert response.status_code == 200
    assert (
        response.json()["activity_id"]
        is None
    )

def test_primary_race_creation_refreshes_current_week() -> None:
    repository = FakeRaceRepository()
    planning_service = (
        FakeCurrentWeekPlanningService()
    )

    client, profile_id = create_client(
        repository,
        planning_service=(
            planning_service
        ),
    )

    response = client.post(
        "/api/races",
        json={
            "date": "2027-07-10",
            "name": "Ultra objectif",
            "location": "Jura",
            "race_type": "trail",
            "priority": "primary",
            "distance_km": 65.0,
            "elevation_gain_m": 3100.0,
            "status": "planned",
        },
    )

    assert response.status_code == 201

    assert len(
        planning_service.calls
    ) == 1

    assert (
        planning_service.calls[0][
            "athlete_profile_id"
        ]
        == profile_id
    )

    assert (
        planning_service.calls[0][
            "additional_context"
        ]
        == (
            "course principale modifiée",
        )
    )


def test_training_race_creation_does_not_refresh_current_week(
) -> None:
    repository = FakeRaceRepository()
    planning_service = (
        FakeCurrentWeekPlanningService()
    )

    client, _ = create_client(
        repository,
        planning_service=(
            planning_service
        ),
    )

    response = client.post(
        "/api/races",
        json={
            "date": (date.today() + timedelta(days=60)).isoformat(),
            "name": "Course préparation",
            "location": "Jura",
            "race_type": "trail",
            "priority": "training",
            "distance_km": 30.0,
            "elevation_gain_m": 1200.0,
            "status": "planned",
        },
    )

    assert response.status_code == 201

    assert (
        planning_service.calls
        == []
    )

def test_primary_race_deletion_refreshes_current_week() -> None:
    repository = FakeRaceRepository()
    planning_service = (
        FakeCurrentWeekPlanningService()
    )

    race = create_race(
        priority="primary",
    )

    repository.races = [
        race
    ]

    client, profile_id = create_client(
        repository,
        planning_service=(
            planning_service
        ),
    )

    response = client.delete(
        f"/api/races/{race.id}"
    )

    assert response.status_code == 204

    assert repository.races == []

    assert len(
        planning_service.calls
    ) == 1

    assert (
        planning_service.calls[0][
            "athlete_profile_id"
        ]
        == profile_id
    )

    assert (
        planning_service.calls[0][
            "additional_context"
        ]
        == (
            "course principale supprimée",
        )
    )


def test_training_race_deletion_does_not_refresh_current_week(
) -> None:
    repository = FakeRaceRepository()
    planning_service = (
        FakeCurrentWeekPlanningService()
    )

    race = create_race(
        priority="training",
    )

    repository.races = [
        race
    ]

    client, _ = create_client(
        repository,
        planning_service=(
            planning_service
        ),
    )

    response = client.delete(
        f"/api/races/{race.id}"
    )

    assert response.status_code == 204

    assert repository.races == []

    assert (
        planning_service.calls
        == []
    )


def test_races_api_keeps_start_time() -> None:
    from datetime import time

    repository = FakeRaceRepository()
    client, _ = create_client(repository)

    response = client.post(
        "/api/races",
        json={
            "date": "2027-07-10",
            "name": "Ultra objectif",
            "location": "Jura",
            "race_type": "trail",
            "priority": "primary",
            "distance_km": 65.0,
            "start_time": "06:30",
            "status": "planned",
        },
    )

    assert response.status_code == 201
    assert response.json()["start_time"] == "06:30:00"
    assert repository.saved[0][1].start_time == time(6, 30)


def _full_payload(race, **changes) -> dict:
    return {
        "date": race.date.isoformat(),
        "name": race.name,
        "location": race.location,
        "race_type": race.race_type,
        "priority": race.priority,
        "distance_km": race.distance_km,
        "status": race.status,
    } | changes


def test_races_api_saves_outcome_and_activity_together() -> None:
    repository = FakeRaceRepository()
    race = create_race()
    repository.races = [race]
    client, _ = create_client(repository)
    activity_id = uuid4()

    for status in ("completed", "abandoned"):
        response = client.put(
            f"/api/races/{race.id}",
            json=_full_payload(race, status=status, activity_id=str(activity_id)),
        )
        assert response.status_code == 200
        assert response.json()["status"] == status
        assert response.json()["activity_id"] == str(activity_id)


def test_not_starting_a_race_refreshes_the_week() -> None:
    """Non-départ annoncé tôt, ou noté juste après : le plan est refait."""

    for days, calls in ((60, 1), (-3, 1), (-40, 0)):
        repository = FakeRaceRepository()
        race = create_race(priority="training")
        race.date = date.today() + timedelta(days=days)
        repository.races = [race]
        planning = FakeCurrentWeekPlanningService()
        client, _ = create_client(repository, planning_service=planning)

        response = client.put(
            f"/api/races/{race.id}",
            json=_full_payload(race, status="not_participated"),
        )

        assert response.status_code == 200
        assert response.json()["planning_warning"] is None
        assert len(planning.calls) == calls


def _outing(provider: str, hour: int) -> Activity:
    start = datetime(2027, 7, 10, hour, 0)
    return Activity(
        id=uuid4(),
        provider=provider,
        provider_activity_id=f"{provider}-{hour}",
        name="Course",
        sport_type="Run",
        start_at=start,
        start_at_local=start,
    )


def test_candidate_activities_hide_provider_duplicates() -> None:
    repository = FakeRaceRepository()
    race = create_race()
    repository.races = [race]
    coros, copy, evening = _outing("coros", 8), _outing("intervals", 8), _outing("coros", 18)
    repository.activities = [coros, copy, evening]
    client, _ = create_client(repository)
    url = f"/api/races/{race.id}/candidate-activities"

    assert [item["id"] for item in client.get(url).json()] == [str(coros.id), str(evening.id)]

    # La copie déjà associée reste celle qui est montrée.
    race.activity_id = copy.id
    assert [item["id"] for item in client.get(url).json()] == [str(copy.id), str(evening.id)]
