"""Bilans COROS : récupération et forme (VO2max, seuil, prédictions)."""

from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from opencoach.coaching.daily_briefing import (
    BriefingCorosRecovery,
    build_daily_briefing,
)
from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, CorosDailyData, User
from opencoach.integrations.coros.fitness_status import (
    collect_text,
    parse_fitness_assessment,
    parse_recovery_status,
)
from opencoach.services.coros_fitness_status import (
    FITNESS_CATEGORY,
    coros_fitness_status,
    refresh_coros_fitness_status,
)

RECOVERY_TEXT = '"Recovery Status\\n=====\\n\\nRecovery: 77%\\nLevel: Normal\\nEstimated Full Recovery: 24h"'
FITNESS_TEXT = (
    '"Fitness Assessment Overview\\n=====\\n\\nVO2max: 49\\nRunning Level: 80\\n'
    'Threshold Pace: 4:45 /km\\n5 km Prediction: 22:46\\n10 km Prediction: 47:20\\n'
    'Half Marathon Prediction: 1:46:15\\nMarathon Prediction: 3:44:21"'
)
NOW = datetime(2026, 12, 8, 11, 0, tzinfo=timezone.utc)


def _response(text):
    return {"content": [{"type": "text", "text": text}], "isError": False}


def test_lecture_des_bilans_texte():
    assert parse_recovery_status(collect_text(_response(RECOVERY_TEXT))) == {
        "recovery_percent": 77,
        "level": "Normal",
        "full_recovery_hours": 24.0,
    }
    assert parse_fitness_assessment(collect_text(_response(FITNESS_TEXT))) == {
        "vo2max": 49,
        "running_level": 80,
        "threshold_pace_seconds_per_km": 285,
        "predictions": {
            "5k": 1366,
            "10k": 2840,
            "half_marathon": 6375,
            "marathon": 13461,
        },
    }
    assert parse_recovery_status("rien d'exploitable") is None
    assert parse_fitness_assessment("rien d'exploitable") is None


@pytest.fixture
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db
    engine.dispose()


@pytest.fixture
def profile(session):
    user = User(id=uuid4(), email=f"{uuid4()}@example.test")
    session.add(user)
    session.flush()
    athlete = AthleteProfile(id=uuid4(), user_id=user.id)
    session.add(athlete)
    session.commit()
    return athlete


class FakeClient:
    def __init__(self):
        self.calls = []

    def call_tool(self, name, arguments):
        # Un seul outil depuis le 2026-12-17 : queryEvoLab, choisi par section.
        assert name == "queryEvoLab"
        self.calls.append(arguments["section"])
        return _response(RECOVERY_TEXT if arguments["section"] == "recovery" else FITNESS_TEXT)


def test_releve_enregistre_un_bilan_par_jour(session, profile):
    client = FakeClient()

    assert refresh_coros_fitness_status(session, profile.id, client, now=NOW) == 2
    # Moins d'une heure après : rien n'est redemandé à COROS.
    assert refresh_coros_fitness_status(
        session, profile.id, client, now=NOW + timedelta(minutes=30), min_age=timedelta(hours=1),
    ) == 0
    assert refresh_coros_fitness_status(
        session, profile.id, client, now=NOW + timedelta(hours=2), min_age=timedelta(hours=1),
    ) == 2

    assert len(client.calls) == 4
    assert session.query(CorosDailyData).count() == 2

    status = coros_fitness_status(session, profile.id, now=NOW + timedelta(hours=3))
    assert status["recovery"]["recovery_percent"] == 77
    assert status["recovery"]["stale"] is False
    assert status["fitness"]["vo2max"] == 49
    assert status["fitness"]["predictions"]["10k"] == 2840
    assert status["fitness"]["vo2max_change_90_days"] is None


def test_recuperation_ancienne_et_evolution_vo2max(session, profile):
    session.add(
        CorosDailyData(
            athlete_profile_id=profile.id,
            metric_date=date(2026, 10, 1),
            category=FITNESS_CATEGORY,
            payload={"vo2max": 46},
        )
    )
    session.commit()
    refresh_coros_fitness_status(session, profile.id, FakeClient(), now=NOW)

    status = coros_fitness_status(session, profile.id, now=NOW + timedelta(hours=13))

    assert status["recovery"]["stale"] is True
    assert status["fitness"]["vo2max_change_90_days"] == 3


def test_sans_bilan():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        assert coros_fitness_status(db, uuid4()) == {"recovery": None, "fitness": None}


def test_briefing_mentionne_la_recuperation_coros():
    lines = build_daily_briefing(
        signals=(),
        data_age_days=0,
        sessions=(),
        checkin=None,
        coros_recovery=BriefingCorosRecovery(percent=42, full_recovery_hours=60),
    )
    assert lines[0] == (
        "Récupération COROS : 42 %, pleine récupération dans 2 jours"
        " — garde les intensités sous contrôle."
    )

    lines = build_daily_briefing(
        signals=(),
        data_age_days=0,
        sessions=(),
        checkin=None,
        coros_recovery=BriefingCorosRecovery(percent=77, full_recovery_hours=24),
    )
    assert lines[0] == "Récupération COROS : 77 %, pleine récupération dans 24 h."


class RecoveryClient(FakeClient):
    """Renvoie la récupération demandée, comme COROS au fil de la journée."""

    def __init__(self, percent):
        super().__init__()
        self.percent = percent

    def call_tool(self, name, arguments):
        if arguments["section"] == "recovery":
            return _response(RECOVERY_TEXT.replace("77%", f"{self.percent}%"))
        return super().call_tool(name, arguments)


def test_recuperation_d_avant_la_seance_gardee_pour_le_score(session, profile):
    """Après la sortie du jour, COROS baisse : le score garde la valeur du matin."""
    from opencoach.database.models import Activity
    from opencoach.services.coros_fitness_status import fresh_recovery_percent

    morning = datetime(2026, 12, 20, 6, 30, tzinfo=timezone.utc)
    day = date(2026, 12, 20)
    client = RecoveryClient(100)
    refresh_coros_fitness_status(session, profile.id, client, now=morning)
    reading = fresh_recovery_percent(session, profile.id, day, now=morning)
    assert (reading.percent, reading.note) == (100.0, None)

    session.add(Activity(
        athlete_profile_id=profile.id,
        provider="coros",
        provider_activity_id="sortie-du-jour",
        name="Course",
        sport_type="Run",
        start_at=datetime(2026, 12, 20, 7, 8),
    ))
    session.commit()
    client.percent = 76
    afternoon = datetime(2026, 12, 20, 14, 0, tzinfo=timezone.utc)
    refresh_coros_fitness_status(session, profile.id, client, now=afternoon)
    refresh_coros_fitness_status(session, profile.id, RecoveryClient(70), now=afternoon + timedelta(hours=1))

    reading = fresh_recovery_percent(session, profile.id, day, now=afternoon + timedelta(hours=1))
    assert (reading.percent, reading.note) == (100.0, "avant ta séance")
    # L'écran garde la valeur du moment, qui baisse normalement après l'effort.
    assert coros_fitness_status(session, profile.id, now=afternoon)["recovery"]["recovery_percent"] == 70


def test_sans_releve_avant_la_seance_valeur_du_moment(session, profile):
    from opencoach.database.models import Activity
    from opencoach.services.coros_fitness_status import fresh_recovery_percent

    session.add(Activity(
        athlete_profile_id=profile.id,
        provider="coros",
        provider_activity_id="sortie-tot",
        name="Course",
        sport_type="Run",
        start_at=datetime(2026, 12, 20, 5, 0),
    ))
    session.commit()
    moment = datetime(2026, 12, 20, 9, 0, tzinfo=timezone.utc)
    refresh_coros_fitness_status(session, profile.id, RecoveryClient(80), now=moment)
    reading = fresh_recovery_percent(session, profile.id, date(2026, 12, 20), now=moment)
    assert (reading.percent, reading.note) == (80.0, None)
