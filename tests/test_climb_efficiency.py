"""Ta montée : tronçons, modèle personnel, prévision et évolution."""

from datetime import date, timedelta

from opencoach.training.climb_efficiency import ClimbSegment, Trace, climb_efficiency, climb_segments

TODAY = date(2026, 12, 29)
ZONES = {"z2": 153, "z3": 162, "z4": 170}


def _trace(day, grade=0.08, speed=2.4):
    """45 min : 15 min à plat puis une montée régulière ; FC qui suit la pente."""

    times = list(range(0, 2700))
    distance, altitude, hearts, d, a = [], [], [], 0.0, 300.0
    for second in times:
        climbing = second >= 900
        d += speed
        if climbing:
            a += speed * grade
        distance.append(d)
        altitude.append(a)
        hearts.append(160 if climbing else 140)
    return Trace(day, times, distance, altitude, hearts)


def test_les_montees_sont_reperees_avec_leur_vam_et_leur_cœur():
    segments = climb_segments(_trace(TODAY))
    assert segments
    first = segments[0]
    assert 7.5 <= first.grade_percent <= 8.5
    assert abs(first.vertical_m_per_hour - 2.4 * 0.08 * 3600) < 60
    assert 155 <= first.heart_rate <= 160
    # Une sortie toute plate n'en donne aucune.
    assert climb_segments(_trace(TODAY, grade=0.0)) == []


def _segments(days_ago, factor, count=6):
    out = []
    for i in range(count):
        grade = 5 + i
        heart = 150 + (i * 7) % 11
        vam = (-300 + 25 * grade + 4 * heart) * factor
        out.append(ClimbSegment(TODAY - timedelta(days=days_ago), grade, vam, heart))
    return out


def test_prevision_et_progres_a_coeur_egal():
    segments = [s for days in range(60, 360, 30) for s in _segments(days, 1.0)]
    segments += [s for days in (5, 15, 30) for s in _segments(days, 1.10)]
    result = climb_efficiency(segments, today=TODAY, zone_tops=ZONES)
    assert result is not None
    assert result.trend == "better" and 6 <= result.change_percent <= 12
    eight = next(item for item in result.forecasts if item.grade_percent == 8 and item.zone == "z3")
    assert 500 <= eight.vertical_m_per_hour <= 600
    assert "plus vite à cœur égal" in result.message


def test_stable_sous_le_bruit_et_rien_sans_assez_de_sorties():
    base = [s for days in range(60, 360, 30) for s in _segments(days, 1.0)]
    stable = climb_efficiency(base + [s for days in (5, 15, 30) for s in _segments(days, 1.02)], today=TODAY, zone_tops=ZONES)
    assert stable is not None and stable.trend == "stable"
    # Deux sorties récentes seulement : pas d'évolution annoncée, mais la prévision reste.
    few = climb_efficiency(base + _segments(5, 1.2) + _segments(10, 1.2), today=TODAY, zone_tops=ZONES)
    assert few is not None and few.trend is None and few.forecasts
    # Trop peu de montées sur l'année : rien.
    assert climb_efficiency(_segments(5, 1.0), today=TODAY, zone_tops=ZONES) is None
