from types import SimpleNamespace

from opencoach.services.weather_position import weather_position


def _profile(**values):
    base = {"latitude": 45.76, "longitude": 4.84, "home_latitude": None, "home_longitude": None}
    return SimpleNamespace(**(base | values))


def test_domicile_prioritaire():
    assert weather_position(_profile(home_latitude=48.87, home_longitude=2.33)) == (48.87, 2.33)


def test_ville_sans_domicile():
    assert weather_position(_profile()) == (45.76, 4.84)


def test_rien_sans_lieu():
    assert weather_position(_profile(latitude=None, longitude=None)) is None
    assert weather_position(None) is None
