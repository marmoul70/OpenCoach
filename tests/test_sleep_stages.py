from datetime import date
from uuid import uuid4

from opencoach.integrations.coros.sleep_stages import parse_sleep_stages
from opencoach.services import sleep_stages as service

TEXT = """Sleep stages, wake-up day 2027-03-10
Main sleep 2027-03-09 22:43:00 – 2027-03-10 06:13:00 (+01:00, 7h30m)
  22:43:00–22:46:00 awake 3m
  22:46:00–23:13:00 light 27m
  23:13:00–01:13:00 deep 2h0m
  01:13:00–02:13:00 rem 1h0m
  02:13:00–06:13:00 light 4h0m
Nap 2027-03-10 13:00:00 – 2027-03-10 13:31:00 (+01:00, 31m)
  13:00:00–13:31:00 light 31m
"""


def test_lecture_des_phases():
    [night] = parse_sleep_stages({"content": [{"type": "text", "text": TEXT}]})
    assert night.day == date(2027, 3, 10)
    main, nap = night.episodes
    assert main.main and not nap.main
    assert main.stages[2] == ("deep", 120)
    assert sum(minutes for _, minutes in main.stages) == 450


class FakeClient:
    calls: list = []

    def __init__(self, token):
        pass

    def call_tool(self, name, args):
        FakeClient.calls.append((name, args))
        return TEXT


def test_nuit_et_cache(monkeypatch):
    service.clear_sleep_stages_cache()
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: "jeton")
    athlete = uuid4()
    night = service.sleep_stages(None, athlete, date(2027, 3, 10), today=date(2027, 3, 12), client_factory=FakeClient)
    assert night["main"]["bedtime"] == "22 h 43" and night["main"]["wake"] == "6 h 13"
    assert night["main"]["asleep_minutes"] == 447
    assert night["main"]["totals"] == {"awake": 3, "rem": 60, "light": 267, "deep": 120}
    assert night["naps"][0]["minutes"] == 31
    assert FakeClient.calls == [("querySleepStages", {"startDate": "20270310", "endDate": "20270310"})]
    # Nuit passée : gardée en mémoire.
    service.sleep_stages(None, athlete, date(2027, 3, 10), today=date(2027, 3, 12), client_factory=FakeClient)
    assert len(FakeClient.calls) == 1
    # Autre nuit sans données.
    assert service.sleep_stages(None, athlete, date(2027, 3, 11), today=date(2027, 3, 12), client_factory=FakeClient) is None
