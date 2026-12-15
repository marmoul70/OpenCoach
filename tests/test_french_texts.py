"""Textes du coach en bon français : virgule décimale, pas de « (s) » ni d'anglais."""

from opencoach.coaching.weekly_assessment import _remaining
from opencoach.readiness.scoring import _duration, _signed


def test_nombres_a_la_francaise():
    assert _signed(31.66) == "+31,7"
    assert _signed(-1.0) == "−1,0"
    assert _duration(6.7) == "6 h 42"


def test_pluriels():
    assert _remaining(1, 1) == "Il reste 1 jour et 1 séance prévue."
    assert _remaining(3, 2) == "Il reste 3 jours et 2 séances prévues."
