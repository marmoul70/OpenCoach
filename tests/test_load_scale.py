"""Échelle charge estimée → charge mesurée de l'athlète."""

from datetime import datetime

from opencoach.models import Activity
from opencoach.training.load_estimation import estimate_load
from opencoach.training.load_scale import calibrate_load_scale


def _run(load, minutes=60, sport="Course extérieure"):
    return Activity(
        provider="coros",
        provider_activity_id=f"{sport}-{load}-{minutes}",
        name="Sortie",
        sport_type=sport,
        start_at=datetime(2026, 12, 1, 8),
        moving_time_seconds=int(minutes * 60),
        training_load=load,
    )


def test_echelle_coros_recalee_sur_les_footings():
    # ~1,9 point par minute chez COROS en endurance.
    runs = [_run(114), _run(108), _run(120), _run(117), _run(111, sport="Trail")]
    scale = calibrate_load_scale(runs)

    assert 4.0 < scale < 4.4
    # 100 min faciles prévues ≈ charge mesurée d'une sortie longue.
    assert 180 < estimate_load(duration_minutes=100, intensity="easy", scale=scale) < 200


def test_echelle_neutre_sans_historique_suffisant():
    assert calibrate_load_scale([_run(114), _run(108)]) == 1.0


def test_autres_sports_et_sorties_courtes_ignores():
    activities = [
        _run(5, sport="Natation piscine"),
        _run(30, minutes=10),
        *(_run(30) for _ in range(4)),
    ]
    assert calibrate_load_scale(activities) == 1.0


def test_echelle_bornee():
    assert calibrate_load_scale([_run(600) for _ in range(5)]) == 8.0
