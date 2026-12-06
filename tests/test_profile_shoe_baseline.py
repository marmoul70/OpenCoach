"""Kilométrage de base d'une chaussure modifiée à la main."""

from opencoach.database.repositories.sql_profile import _adjusted_baseline


def test_nouvelle_chaussure_prend_les_km_saisis():
    assert _adjusted_baseline(
        previous_distance=None, previous_baseline=None, new_distance=300
    ) == 300.0


def test_correction_manuelle_decale_la_base():
    # 100 km de base + 50 km d'activités = 150 ; l'athlète corrige à 420.
    assert _adjusted_baseline(
        previous_distance=150, previous_baseline=100, new_distance=420
    ) == 370.0


def test_km_inchanges_conservent_la_base():
    assert _adjusted_baseline(
        previous_distance=150, previous_baseline=100, new_distance=150
    ) == 100.0


def test_base_jamais_negative():
    assert _adjusted_baseline(
        previous_distance=150, previous_baseline=10, new_distance=0
    ) == 0.0
