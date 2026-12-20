"""Historique de forme COROS (EvoLab) et alerte sur un outil disparu."""

import logging
from datetime import date
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from opencoach.database import models  # noqa: F401
from opencoach.database.base import Base
from opencoach.database.models import AthleteProfile, CorosDailyData, IntegrationConnection, User, WellnessDaily
from opencoach.integrations.coros.fitness_status import parse_evolab_history
from opencoach.integrations.coros.required_tools import REQUIRED_TOOLS, report_missing_tools
from opencoach.services.coros_fitness_history import (
    HISTORY_DONE_KEY,
    import_coros_fitness_history,
    import_fitness_history_once_safely,
)
from opencoach.services.pace_suggestion import load_pace_suggestion

# Forme réelle de la réponse COROS (2026-12-17), valeurs inventées.
HISTORY = """EvoLab — 2026-10-01 to 2026-10-25
2026-10-25: load 6-week 59, load 7-day 56, ratio 0.94
2026-10-24: VO2max 50, running level 81.3, threshold pace 4:30 /km, threshold HR 165 bpm, load 6-week 61, load 7-day 77, ratio 1.26
2026-10-23:
2026-10-20: VO2max 49, running level 80.2, threshold pace 4:31 /km, threshold HR 164 bpm, load 6-week 60, load 7-day 72, ratio 1.2
2026-10-03: VO2max 47, running level 79.4, threshold pace 4:47 /km, threshold HR 164 bpm
"""


def _response(text):
    return {"content": [{"type": "text", "text": text}]}


class Client:
    def __init__(self, text=HISTORY):
        self.calls = []
        self.text = text

    def call_tool(self, name, arguments):
        self.calls.append((name, arguments))
        return _response(self.text)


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
    athlete = AthleteProfile(id=uuid4(), user_id=user.id, vma=17.0)
    session.add(athlete)
    session.commit()
    return athlete


def test_lecture_de_l_historique_evolab():
    days = parse_evolab_history(HISTORY)
    assert [day["date"] for day in days] == ["2026-10-03", "2026-10-20", "2026-10-24", "2026-10-25"]
    assert days[2] == {
        "date": "2026-10-24", "vo2max": 50, "running_level": 81.3, "threshold_pace_seconds_per_km": 270,
        "threshold_hr": 165, "load_long": 61, "load_short": 77,
    }
    assert days[0]["load_long"] is None
    assert days[3]["vo2max"] is None


def test_l_historique_complete_sans_jamais_remplacer(session, profile):
    # Un relevé du jour existe déjà : il reste tel quel.
    session.add(CorosDailyData(
        athlete_profile_id=profile.id, metric_date=date(2026, 10, 24), category="fitness_assessment",
        payload={"vo2max": 51, "threshold_pace_seconds_per_km": 268, "predictions": {"5k": 1300}},
    ))
    session.add(WellnessDaily(athlete_profile_id=profile.id, provider="coros", date=date(2026, 10, 20), fitness_ctl=58))
    session.commit()
    client = Client()

    added = import_coros_fitness_history(session, profile.id, client, today=date(2026, 10, 25))
    session.commit()

    assert client.calls == [("queryEvoLab", {"section": "overview", "startDate": "20251025", "endDate": "20261025"})]
    assert added == {"fitness": 2, "load": 3}
    rows = {row.metric_date: row.payload for row in session.scalars(
        select(CorosDailyData).where(CorosDailyData.category == "fitness_assessment"))}
    assert rows[date(2026, 10, 24)]["vo2max"] == 51
    assert rows[date(2026, 10, 3)]["threshold_pace_seconds_per_km"] == 287
    assert rows[date(2026, 10, 3)]["source"] == "evolab_history"
    wellness = {row.date: (row.fitness_ctl, row.fatigue_atl) for row in session.scalars(select(WellnessDaily))}
    assert wellness[date(2026, 10, 20)] == (58, None)
    assert wellness[date(2026, 10, 24)] == (61, 77)
    assert wellness[date(2026, 10, 25)] == (59, 56)


def test_la_charge_deja_relevee_n_est_pas_doublee(session, profile):
    session.add(CorosDailyData(
        athlete_profile_id=profile.id, metric_date=date(2026, 10, 25), category="training_load",
        payload={"data": "Training Load Assessment\n\n2026-10-25\nShort-Term Load: 56\nLong-Term Load: 59\n"},
    ))
    session.commit()
    added = import_coros_fitness_history(session, profile.id, Client(), today=date(2026, 10, 25))
    # Seuls les jours d'avant la fenêtre de 7 jours du relevé existant.
    assert added["load"] == 0


def test_l_historique_n_est_releve_qu_une_fois(session, profile):
    session.add(IntegrationConnection(athlete_profile_id=profile.id, provider="coros", enabled=True, config={}))
    session.commit()
    client = Client()
    import_fitness_history_once_safely(session, profile.id, client)
    import_fitness_history_once_safely(session, profile.id, client)
    assert len(client.calls) == 1
    connection = session.scalar(select(IntegrationConnection))
    assert connection.config[HISTORY_DONE_KEY]["fitness"] == 3


def test_un_echec_ne_marque_pas_l_historique_comme_fait(session, profile):
    session.add(IntegrationConnection(athlete_profile_id=profile.id, provider="coros", enabled=True, config={}))
    session.commit()

    class Broken(Client):
        def call_tool(self, name, arguments):
            raise RuntimeError("COROS indisponible")

    import_fitness_history_once_safely(session, profile.id, Broken())
    assert HISTORY_DONE_KEY not in session.scalar(select(IntegrationConnection)).config


def test_l_historique_permet_la_suggestion_de_vma_sans_attendre(session, profile):
    # Allure seuil COROS nettement plus rapide que celle du programme, sur trois semaines.
    from datetime import timedelta

    lines = "\n".join(
        f"{date(2026, 11, 27) + timedelta(days=offset)}: VO2max 52, running level 85, threshold pace 3:55 /km"
        for offset in range(21)
    )
    import_coros_fitness_history(session, profile.id, Client("EvoLab\n" + lines), today=date(2026, 12, 17))
    session.commit()
    suggestion = load_pace_suggestion(session, profile.id, today=date(2026, 12, 17))
    assert suggestion is not None and suggestion.faster


def test_un_outil_coros_disparu_part_dans_le_journal(caplog):
    with caplog.at_level(logging.ERROR, logger="opencoach.integrations.coros.required_tools"):
        assert report_missing_tools(set(REQUIRED_TOOLS) - {"queryEvoLab"}) == ["queryEvoLab"]
    assert "queryEvoLab" in caplog.text and "récupération" in caplog.text
    caplog.clear()
    assert report_missing_tools(set(REQUIRED_TOOLS) | {"autreOutil"}) == []
    assert caplog.text == ""


def test_tous_les_outils_appeles_sont_surveilles():
    """Un outil appelé dans le code doit figurer dans REQUIRED_TOOLS."""
    import pathlib
    import re

    root = pathlib.Path(__file__).resolve().parents[1] / "app" / "opencoach"
    called = set()
    for path in root.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        called |= set(re.findall(r"call_tool\(\s*\"([A-Za-z]+)\"", text))
    called |= {"queryEvoLab"}
    assert called <= set(REQUIRED_TOOLS), called - set(REQUIRED_TOOLS)
    # Résumé des sorties : appelé par son nom dans une variable.
    from opencoach.integrations.coros.sync import ACTIVITY_SUMMARY_TOOLS

    assert ACTIVITY_SUMMARY_TOOLS[0] in REQUIRED_TOOLS
