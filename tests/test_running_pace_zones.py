from opencoach.training.running_pace_zones import pace_zones, seconds_in_zones


def test_zones_calees_sur_le_seuil_comme_coros():
    zones = {zone.key: zone for zone in pace_zones(285)}
    assert (zones["endurance"].fastest_seconds_per_km, zones["endurance"].slowest_seconds_per_km) == (341, 405)
    assert (zones["threshold"].fastest_seconds_per_km, zones["threshold"].slowest_seconds_per_km) == (279, 308)
    assert (zones["speed"].fastest_seconds_per_km, zones["speed"].slowest_seconds_per_km) == (253, 278)
    assert zones["sprint"].fastest_seconds_per_km is None
    assert zones["sprint"].slowest_seconds_per_km == 253


def test_temps_par_zone_depuis_les_flux_et_les_moyennes():
    zones = pace_zones(285)
    times = [0, 10, 20, 30, 200, 210]  # 30 → 200 : pause ignorée
    speeds = [None, 1000 / 360, 1000 / 360, 1000 / 290, 1000 / 290, 1000 / 240]
    totals = seconds_in_zones(zones, [(times, speeds)], [(1000 / 270, 600)])
    assert totals == {"endurance": 20.0, "threshold": 10.0, "speed": 600.0, "sprint": 10.0}


def test_allure_trop_lente_ou_arret_ignores():
    zones = pace_zones(285)
    totals = seconds_in_zones(zones, [([0, 10, 20], [0, 0, 1000 / 600])])
    assert sum(totals.values()) == 0
