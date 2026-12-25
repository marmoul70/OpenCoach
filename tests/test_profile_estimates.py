import pytest

from opencoach.physiology.profile_estimates import heart_estimate, max_heart_rate_from_age, vma_from_race


def test_fc_max_selon_l_age():
    assert max_heart_rate_from_age(40) == 180
    assert max_heart_rate_from_age(25) == 190


def test_zones_friel_depuis_la_fc_max_estimee():
    estimate = heart_estimate(age=40, max_heart_rate=None, resting_heart_rate=None)
    assert estimate.max_estimated and estimate.max_heart_rate == 180
    assert estimate.threshold_heart_rate_2 == 162
    assert estimate.zones == {"z1": 136, "z2": 144, "z3": 152, "z4": 160, "z5": 180}
    assert estimate.threshold_heart_rate_1 == 144


def test_fc_de_repos_utilisee_si_connue():
    estimate = heart_estimate(age=None, max_heart_rate=190, resting_heart_rate=50)
    assert not estimate.max_estimated
    assert estimate.threshold_heart_rate_2 == 169


@pytest.mark.parametrize("values", [
    {"age": None, "max_heart_rate": None, "resting_heart_rate": None},
    {"age": 5, "max_heart_rate": None, "resting_heart_rate": None},
    {"age": None, "max_heart_rate": 300, "resting_heart_rate": None},
])
def test_rien_sans_valeur_plausible(values):
    assert heart_estimate(**values) is None


def test_vma_depuis_un_temps_de_course():
    assert vma_from_race(10, 50 * 60) == pytest.approx(13.7, abs=0.1)
    assert vma_from_race(5, 20 * 60) == pytest.approx(16.2, abs=0.1)
    assert vma_from_race(42.195, 4 * 3600) == pytest.approx(13.5, abs=0.1)
    assert vma_from_race(10, 10 * 60) is None
    assert vma_from_race(0.5, 120) is None


def test_route_des_estimations():
    from fastapi.testclient import TestClient

    from opencoach.api.app import create_app

    client = TestClient(create_app())
    body = client.get("/api/profile/estimates", params={"age": 40, "race_km": 10, "race_seconds": 3000}).json()
    assert body["heart"]["max_heart_rate"] == 180 and body["heart"]["zones"]["z5"] == 180
    assert body["vma"] == 13.7
    assert client.get("/api/profile/estimates").json() == {"heart": None, "vma": None}
