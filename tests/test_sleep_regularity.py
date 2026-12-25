"""Régularité des horaires de sommeil (14 dernières nuits)."""

from datetime import date, datetime, timedelta

from opencoach.coaching.sleep_regularity import NightTimes, sleep_regularity
from opencoach.services.sleep_regularity import clear_sleep_regularity_cache, load_sleep_regularity

MONDAY = date(2027, 3, 1)


def _night(day: date, bed: str, wake: str) -> NightTimes:
    bed_h, bed_m = map(int, bed.split(":"))
    wake_h, wake_m = map(int, wake.split(":"))
    start_day = day - timedelta(days=1) if bed_h >= 12 else day
    return NightTimes(day, datetime.combine(start_day, datetime.min.time()).replace(hour=bed_h, minute=bed_m),
                      datetime.combine(day, datetime.min.time()).replace(hour=wake_h, minute=wake_m))


def test_trop_peu_de_nuits():
    assert sleep_regularity([_night(MONDAY + timedelta(days=i), "22:30", "6:30") for i in range(6)]) is None


def test_horaires_reguliers_meme_apres_minuit():
    nights = [_night(MONDAY + timedelta(days=i), "23:50" if i % 2 else "0:10", "7:00") for i in range(10)]
    result = sleep_regularity(nights)
    assert result.level == "regular" and result.bedtime_spread == 10
    assert result.usual_bedtime == "0\u00a0h\u00a000"


def test_irregulier_et_decalage_du_week_end():
    nights = []
    for i in range(14):
        day = MONDAY + timedelta(days=i)
        weekend = day.weekday() >= 5
        nights.append(_night(day, "1:30" if weekend else ("21:30" if i % 2 else "0:30"), "10:00" if weekend else "6:30"))
    result = sleep_regularity(nights)
    assert result.level == "irregular"
    assert result.weekend_shift >= 120
    assert "Le week-end, ta nuit est décalée" in result.message and "plus tard" in result.message


class _Client:
    calls: list = []

    def __init__(self, token):
        pass

    def call_tool(self, name, arguments):
        _Client.calls.append(arguments)
        return {"content": [{"type": "text", "text": ""}]}


def test_deux_appels_de_sept_nuits(monkeypatch):
    clear_sleep_regularity_cache()
    monkeypatch.setattr("opencoach.services.coros_activity_details.coros_access_token", lambda db, athlete: "jeton")
    _Client.calls = []
    assert load_sleep_regularity(None, "a", today=date(2027, 3, 14), client_factory=_Client) is None
    assert _Client.calls == [
        {"startDate": "20270301", "endDate": "20270307"},
        {"startDate": "20270308", "endDate": "20270314"},
    ]
