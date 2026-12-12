from datetime import (
    date,
    timedelta,
)
from uuid import uuid4

from opencoach.coaching.session_load import classify_session_load
from opencoach.models import (
    TrainingSession,
)


MONDAY = date(
    2026,
    9,
    7,
)


def make_session(
    *,
    day: int,
    session_type: str,
    intensity: str = "moderate",
    sport_type: str = "run",
    title: str = "Séance",
    duration: int = 60,
    status: str = "planned",
    activity=False,
):
    return TrainingSession(
        id=uuid4(),
        date=(
            MONDAY
            + timedelta(
                days=day
            )
        ),
        type=session_type,
        sport_type=sport_type,
        title=title,
        description="",
        duration_minutes=duration,
        intensity=intensity,
        status=status,
        activity_id=(
            uuid4()
            if activity
            else None
        ),
    )


def test_classifies_training_load():
    assert (
        classify_session_load(
            make_session(
                day=1,
                session_type="strength_lower_body",
                sport_type="strength",
            )
        )
        == "strength"
    )

    assert (
        classify_session_load(
            make_session(
                day=1,
                session_type="threshold",
                intensity="hard",
            )
        )
        == "quality"
    )

    assert (
        classify_session_load(
            make_session(
                day=1,
                session_type="long_endurance",
            )
        )
        == "long"
    )

    assert (
        classify_session_load(
            make_session(
                day=1,
                session_type="aerobic_easy",
                intensity="easy",
            )
        )
        == "easy"
    )



def test_explicit_easy_type_wins_over_stale_strength_sport_type():
    session = make_session(
        day=1,
        session_type="aerobic_easy",
        intensity="easy",
        sport_type="strength",
    )

    assert (
        classify_session_load(
            session
        )
        == "easy"
    )


def test_explicit_quality_type_wins_over_stale_strength_sport_type():
    session = make_session(
        day=1,
        session_type="threshold",
        intensity="hard",
        sport_type="strength",
    )

    assert (
        classify_session_load(
            session
        )
        == "quality"
    )
