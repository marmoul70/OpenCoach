from datetime import datetime
from types import SimpleNamespace

from opencoach.database.repositories.activity_dedup import deduplicate_activities
from opencoach.services.fit_import import refine_trail_sport


def _activity(provider, minute, name="x"):
    return SimpleNamespace(provider=provider, start_at=datetime(2026, 8, 6, 15, minute), name=name)


def test_doublon_coros_intervals_garde_coros_et_l_ordre():
    activities = [
        _activity("intervals", 0, "Run"),
        _activity("coros", 0, "Course extérieure"),
        _activity("coros", 40, "Autre sortie"),
        _activity("intervals", 55, "Seule chez Intervals"),
    ]
    kept = deduplicate_activities(activities)
    assert [item.name for item in kept] == ["Course extérieure", "Autre sortie", "Seule chez Intervals"]


def test_deux_sorties_proches_du_meme_fournisseur_sont_gardees():
    activities = [_activity("coros", 0), _activity("coros", 5)]
    assert len(deduplicate_activities(activities)) == 2


def test_trail_reconnu_par_le_nom_ou_le_denivele():
    assert refine_trail_sport("Course extérieure", "Trail le matin", 10000, 100) == "Trail"
    assert refine_trail_sport("Course extérieure", "Sortie forêt", 9800, 279) == "Trail"
    assert refine_trail_sport("Course extérieure", "Footing", 10000, 120) == "Course extérieure"
    assert refine_trail_sport("Course extérieure", "Côte", 1000, 80) == "Course extérieure"
    assert refine_trail_sport("Renforcement musculaire", "Renfo trail", None, None) == "Renforcement musculaire"
