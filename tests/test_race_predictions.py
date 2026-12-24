from datetime import date

from opencoach.services.race_predictions import prediction_message, seconds_text


def _point(day, ten_k, five_k=None):
    point = {"day": day, "10k": ten_k}
    if five_k:
        point["5k"] = five_k
    return point


def test_ecriture_des_temps():
    assert seconds_text(-25) == "25 s"
    assert seconds_text(95) == "1 min 35"
    assert seconds_text(3720) == "1 h 02"


def test_progression_stable_ou_baisse():
    assert prediction_message([_point(date(2027, 1, 4), 2900), _point(date(2027, 2, 1), 2850)]) == (
        "Ton 10 km prédit a gagné 50 s depuis le 4 janvier : ta forme progresse."
    )
    assert "stables" in prediction_message([_point(date(2027, 1, 4), 2900), _point(date(2027, 2, 1), 2890)])
    assert "a perdu 1 min" in prediction_message([_point(date(2027, 1, 4), 2900), _point(date(2027, 2, 1), 2960)])


def test_pas_assez_de_releves():
    assert prediction_message([_point(date(2027, 1, 4), 2900)]) is None
