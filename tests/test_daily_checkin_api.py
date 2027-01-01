from datetime import date
from uuid import uuid4

from fastapi.testclient import TestClient

from opencoach.api.app import create_app
from opencoach.api.coaching.dependencies import (
    get_daily_adaptation_repository,
    get_daily_checkin_repository,
    get_training_session_repository,
)
from opencoach.api.intervals import (
    get_current_athlete_profile_id,
)
from opencoach.api.profile import (
    get_profile_service,
)
from opencoach.coaching.daily_adaptation import (
    CoachAdaptationProposal,
)
from opencoach.coaching.daily_checkin import (
    AthleteDailyCheckIn,
)
from opencoach.models import (
    AthleteProfile,
    TrainingSession,
)


class FakeDailyCheckInRepository:
    def __init__(self) -> None:
        self.checkin = None

    def save(
        self,
        athlete_profile_id,
        checkin,
    ):
        del athlete_profile_id

        saved = AthleteDailyCheckIn(
            id=(
                self.checkin.id
                if self.checkin is not None
                else uuid4()
            ),
            date=checkin.date,
            energy_rating=checkin.energy_rating,
            pain_wellness_rating=(
                checkin.pain_wellness_rating
            ),
            illness=checkin.illness,
            unavailable=checkin.unavailable,
            pain_locations=checkin.pain_locations,
            note=checkin.note,
        )

        self.checkin = saved

        return saved

    def get_for_date(
        self,
        athlete_profile_id,
        checkin_date,
    ):
        del athlete_profile_id

        if self.checkin is None:
            return None

        if self.checkin.date != checkin_date:
            return None

        return self.checkin

    def list_between(self, athlete_profile_id, start_date, end_date):
        del athlete_profile_id
        if self.checkin is None or not start_date <= self.checkin.date <= end_date:
            return {}
        return {self.checkin.date: self.checkin}


class FakeDailyAdaptationRepository:
    def __init__(self) -> None:
        self.proposals = {}

    def save(
        self,
        athlete_profile_id,
        proposal,
    ):
        del athlete_profile_id

        saved = CoachAdaptationProposal(
            id=(
                proposal.id
                if proposal.id is not None
                else uuid4()
            ),
            checkin_id=proposal.checkin_id,
            reason=proposal.reason,
            recommendation=(
                proposal.recommendation
            ),
            decision=proposal.decision,
        )

        self.proposals[
            saved.checkin_id
        ] = saved

        return saved

    def delete_for_checkin(
        self,
        athlete_profile_id,
        checkin_id,
    ):
        del athlete_profile_id

        self.proposals.pop(
            checkin_id,
            None,
        )

    def get_for_checkin(
        self,
        athlete_profile_id,
        checkin_id,
    ):
        del athlete_profile_id

        return self.proposals.get(
            checkin_id
        )


class FakeProfileService:
    def get_profile(
        self,
    ) -> AthleteProfile:
        athlete = AthleteProfile()

        athlete.training.available_days = [
            0,
            2,
            4,
            6,
        ]

        return athlete


class FakeTrainingSessionRepository:
    def __init__(self) -> None:
        self.sessions = [
            TrainingSession(
                id=uuid4(),
                date=date.today(),
                type="threshold",
                sport_type="Run",
                title="Travail au seuil",
                description="Séance qualitative.",
                duration_minutes=60,
                intensity="hard",
                status="planned",
                planning_key=(
                    f"{date.today().isoformat()}:threshold"
                ),
            )
        ]

        self.saved = []

    def get_session(
        self,
        athlete_profile_id,
        session_id,
    ):
        del athlete_profile_id

        return next(
            (
                session
                for session
                in self.sessions
                if session.id == session_id
            ),
            None,
        )

    def list_sessions_between(
        self,
        athlete_profile_id,
        start_date,
        end_date,
    ):
        del athlete_profile_id

        return [
            session
            for session in self.sessions
            if (
                start_date
                <= session.date
                <= end_date
            )
        ]

    def update_status(
        self,
        athlete_profile_id,
        session_id,
        status,
    ):
        session = self.get_session(
            athlete_profile_id,
            session_id,
        )

        if session is None:
            raise RuntimeError(
                "Séance introuvable."
            )

        session.status = status

        return session


    def save_session(
        self,
        athlete_profile_id,
        session,
    ):
        del athlete_profile_id

        if session.id is None:
            session.id = uuid4()

            self.sessions.append(
                session
            )

        else:
            for index, existing in enumerate(
                self.sessions
            ):
                if existing.id == session.id:
                    self.sessions[index] = session
                    break
            else:
                self.sessions.append(
                    session
                )

        self.saved.append(
            session
        )

        return session

def _client():
    app = create_app()

    athlete_profile_id = uuid4()

    checkins = (
        FakeDailyCheckInRepository()
    )

    adaptations = (
        FakeDailyAdaptationRepository()
    )

    training_sessions = (
        FakeTrainingSessionRepository()
    )

    profile_service = (
        FakeProfileService()
    )


    app.dependency_overrides[
        get_current_athlete_profile_id
    ] = lambda: athlete_profile_id

    app.dependency_overrides[
        get_daily_checkin_repository
    ] = lambda: checkins

    app.dependency_overrides[
        get_daily_adaptation_repository
    ] = lambda: adaptations

    app.dependency_overrides[
        get_training_session_repository
    ] = lambda: training_sessions

    app.dependency_overrides[
        get_profile_service
    ] = lambda: profile_service


    return (
        TestClient(app),
        checkins,
        adaptations,
        training_sessions,
    )


def test_good_checkin_creates_no_adaptation() -> None:
    client, _, _, _ = _client()

    response = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 5,
            "pain_wellness_rating": 5,
            "illness": False,
            "unavailable": False,
        },
    )

    assert response.status_code == 201

    payload = response.json()

    assert (
        payload["checkin"][
            "energy_rating"
        ]
        == 5
    )

    assert payload["adaptation"] is None


def test_three_hearts_creates_pending_proposal() -> None:
    client, _, _, _ = _client()

    response = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 5,
            "pain_wellness_rating": 3,
            "pain_locations": [
                {
                    "area": "lower_back",
                    "side": "center",
                }
            ],
        },
    )

    assert response.status_code == 201

    adaptation = (
        response.json()[
            "adaptation"
        ]
    )

    assert adaptation is not None

    assert (
        adaptation["decision"]
        == "pending"
    )

    assert (
        adaptation[
            "awaiting_athlete_decision"
        ]
        is True
    )

    assert (
        adaptation[
            "adaptation_authorized"
        ]
        is False
    )

    assert (
        "bas du dos · au centre"
        in adaptation["reason"]
    )


def test_three_stars_creates_pending_proposal() -> None:
    client, _, _, _ = _client()

    response = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 3,
            "pain_wellness_rating": 5,
        },
    )

    assert response.status_code == 201

    assert (
        response.json()[
            "adaptation"
        ]["decision"]
        == "pending"
    )


def test_illness_creates_strong_recommendation() -> None:
    client, _, _, _ = _client()

    response = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 5,
            "pain_wellness_rating": 5,
            "illness": True,
        },
    )

    assert response.status_code == 201

    adaptation = (
        response.json()[
            "adaptation"
        ]
    )

    assert adaptation is not None

    assert (
        "Mieux vaut ne pas faire la séance"
        in adaptation[
            "recommendation"
        ]
    )


def test_today_returns_saved_checkin_and_proposal() -> None:
    client, _, _, _ = _client()

    created = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 4,
            "pain_wellness_rating": 3,
        },
    )

    assert created.status_code == 201

    response = client.get(
        "/api/coach/check-in/today"
    )

    assert response.status_code == 200

    payload = response.json()

    assert (
        payload["checkin"]["id"]
        == created.json()[
            "checkin"
        ]["id"]
    )

    assert (
        payload["adaptation"][
            "decision"
        ]
        == "pending"
    )


def test_today_returns_null_without_checkin() -> None:
    client, _, _, _ = _client()

    response = client.get(
        "/api/coach/check-in/today"
    )

    assert response.status_code == 200
    assert response.json() is None


def test_athlete_can_decline_proposal() -> None:
    client, _, _, _ = _client()

    created = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 3,
            "pain_wellness_rating": 5,
        },
    )

    checkin_id = (
        created.json()[
            "checkin"
        ]["id"]
    )

    response = client.post(
        (
            "/api/coach/check-in/"
            f"{checkin_id}"
            "/adaptation/decline"
        )
    )

    assert response.status_code == 200

    payload = response.json()

    assert (
        payload["decision"]
        == "declined"
    )

    assert (
        payload[
            "adaptation_authorized"
        ]
        is False
    )


def test_invalid_rating_is_rejected() -> None:
    client, _, _, _ = _client()

    response = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 6,
            "pain_wellness_rating": 5,
        },
    )

    assert response.status_code == 422


def test_five_hearts_with_location_is_rejected() -> None:
    client, _, _, _ = _client()

    response = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 5,
            "pain_wellness_rating": 5,
            "pain_locations": [
                {
                    "area": "knee",
                    "side": "left",
                }
            ],
        },
    )

    assert response.status_code == 422


def test_pending_adaptation_is_removed_when_checkin_returns_to_normal() -> None:
    client, _, adaptations, _ = (
        _client()
    )

    first = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 5,
            "pain_wellness_rating": 5,
            "unavailable": True,
        },
    )

    assert first.status_code == 201

    first_payload = first.json()

    assert (
        first_payload["checkin"]["unavailable"]
        is True
    )

    assert (
        first_payload["adaptation"]
        is not None
    )

    assert (
        first_payload["adaptation"]["decision"]
        == "pending"
    )

    checkin_id = first_payload[
        "checkin"
    ]["id"]

    assert len(
        adaptations.proposals
    ) == 1

    second = client.post(
        "/api/coach/check-in",
        json={
            "energy_rating": 5,
            "pain_wellness_rating": 5,
            "illness": False,
            "unavailable": False,
        },
    )

    assert second.status_code == 201

    payload = second.json()

    assert (
        payload["checkin"]["id"]
        == checkin_id
    )

    assert (
        payload["checkin"]["unavailable"]
        is False
    )

    assert (
        payload["checkin"]["illness"]
        is False
    )

    assert (
        payload["checkin"]["energy_rating"]
        == 5
    )

    assert (
        payload["checkin"]["pain_wellness_rating"]
        == 5
    )

    assert (
        payload["adaptation"]
        is None
    )

    assert (
        adaptations.proposals
        == {}
    )

    today = client.get(
        "/api/coach/check-in/today"
    )

    assert today.status_code == 200

    today_payload = today.json()

    assert (
        today_payload["checkin"]["unavailable"]
        is False
    )

    assert (
        today_payload["adaptation"]
        is None
    )


def test_history_returns_last_days_with_today_last() -> None:
    client, _, _, _ = _client()
    client.post(
        "/api/coach/check-in",
        json={"energy_rating": 4, "pain_wellness_rating": 5, "illness": False, "unavailable": False},
    )

    response = client.get("/api/coach/check-in/history?days=7")

    assert response.status_code == 200
    days = response.json()
    assert len(days) == 7
    assert days[-1]["day"] == date.today().isoformat()
    assert days[-1]["energy_rating"] == 4 and days[-1]["pain_wellness_rating"] == 5
    assert days[0]["energy_rating"] is None
    assert client.get("/api/coach/check-in/history?days=40").status_code == 422


def _save(client, **values):
    return client.post(
        "/api/coach/check-in",
        json={"energy_rating": 5, "pain_wellness_rating": 5, **values},
    ).json()


def test_no_decision_without_planned_session() -> None:
    client, _, _, sessions = _client()
    sessions.sessions[0].status = "completed"

    state = _save(client, illness=True)

    assert state["planned_sessions"] == []
    assert state["adaptation"] is None


def test_planned_sessions_are_exposed() -> None:
    client, _, _, _ = _client()

    state = _save(client, illness=True)

    assert [item["title"] for item in state["planned_sessions"]] == ["Travail au seuil"]


def test_new_illness_reopens_the_decision() -> None:
    client, _, _, _ = _client()
    first = _save(client, energy_rating=3)
    client.post(f"/api/coach/check-in/{first['checkin']['id']}/adaptation/decline")

    assert _save(client, energy_rating=3)["adaptation"]["decision"] == "declined"
    assert _save(client, energy_rating=3, illness=True)["adaptation"]["decision"] == "pending"


def test_pain_location_does_not_reopen_the_decision() -> None:
    client, _, _, _ = _client()
    first = _save(client, pain_wellness_rating=3)
    client.post(f"/api/coach/check-in/{first['checkin']['id']}/adaptation/decline")

    state = _save(
        client,
        pain_wellness_rating=3,
        pain_locations=[{"area": "knee", "side": "left"}],
    )

    assert state["adaptation"]["decision"] == "declined"
