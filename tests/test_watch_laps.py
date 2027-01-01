import json
from types import SimpleNamespace
from uuid import uuid4

from opencoach.integrations.coros.laps import parse_laps
from opencoach.services import watch_laps as service

RESPONSE = json.dumps({
    "lapGroups": [
        {"type": 2, "laps": [
            {"lapIndex": 1, "distance": 100000, "time": 392.0, "avgHr": 127, "maxHr": 161, "avgCadence": 174, "elevGain": 0.0},
            {"lapIndex": 2, "distance": 76800, "time": 274.0, "avgHr": 142, "maxHr": 150, "avgCadence": 176, "elevGain": 3.0},
        ]},
        {"type": -1, "laps": [{"lapIndex": 1, "distance": 176800, "time": 666.0}]},
    ]
})


def test_lecture_des_tours():
    laps = parse_laps({"content": [{"type": "text", "text": RESPONSE}]})
    assert [lap["distance_m"] for lap in laps] == [1000.0, 768.0]
    assert laps[0]["label"] == "Tour 1" and laps[0]["moving_time_seconds"] == 392
    assert laps[0]["average_speed_mps"] == round(1000 / 392, 3)
    assert laps[1]["elevation_gain_m"] == 3.0
    assert parse_laps("pas du JSON") == []


class FakeClient:
    calls: list = []

    def __init__(self, token):
        pass

    def call_tool(self, name, args):
        FakeClient.calls.append((name, args))
        return RESPONSE


def test_tours_gardes_en_memoire(monkeypatch):
    service.clear_watch_laps_cache()
    FakeClient.calls = []
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: "jeton")
    monkeypatch.setattr("opencoach.services.coros_activity_details._sport_codes_from_snapshots", lambda db, athlete: {"111": 100})
    activity = SimpleNamespace(id=uuid4(), athlete_profile_id=uuid4(), provider="coros", provider_activity_id="111", sport_type="Course")
    assert len(service.watch_laps(None, activity, client_factory=FakeClient)) == 2
    assert len(service.watch_laps(None, activity, client_factory=FakeClient)) == 2
    assert FakeClient.calls == [("queryActivityLapData", {"labelId": "111", "sportType": 100})]


def test_autre_fournisseur():
    activity = SimpleNamespace(id=uuid4(), athlete_profile_id=uuid4(), provider="intervals", provider_activity_id="1", sport_type="Run")
    assert service.watch_laps(None, activity) == []


def test_coros_injoignable_au_renouvellement_de_l_acces(monkeypatch):
    service.clear_watch_laps_cache()

    def unreachable(db, athlete):
        raise OSError("réseau coupé")

    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", unreachable)
    monkeypatch.setattr("opencoach.services.coros_activity_details._sport_codes_from_snapshots", lambda db, athlete: {"111": 100})
    activity = SimpleNamespace(id=uuid4(), athlete_profile_id=uuid4(), provider="coros", provider_activity_id="111", sport_type="Course")
    assert service.watch_laps(None, activity, client_factory=FakeClient) == []
