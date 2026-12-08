"""Montées, descentes, meilleurs efforts et ressenti d'une sortie."""

from opencoach.coaching.activity_analysis import ActivityAnalysisInput, analyze_activity
from opencoach.coaching.athlete_feel import athlete_feel, coros_perceived_effort
from opencoach.models import ActivityDetail, ActivityStream, ActivityStreams
from opencoach.training.activity_detail_view import build_chart
from opencoach.training.activity_segments import (
    _pivots,
    best_efforts,
    detect_climbs,
    is_running_sport,
)


def _detail(distances, altitudes=None, *, heart_rates=None, watts=None, cadence=None):
    count = len(distances)

    def stream(name, values):
        return ActivityStream(name, tuple(values)) if values is not None else None

    return ActivityDetail(
        provider_activity_id="1",
        streams=ActivityStreams(
            time=stream("time", range(count)),
            distance=stream("distance", distances),
            altitude=stream("altitude", altitudes),
            heartrate=stream("heartrate", heart_rates),
            watts=stream("watts", watts),
            cadence=stream("cadence", cadence),
        ),
    )


def _hill_course():
    """1 km de plat, 1 km à +6 %, 500 m de petit replat, 1 km à -6 %, à 3 m/s."""
    distances, altitudes = [], []
    distance, altitude = 0.0, 100.0
    for meters, grade in ((1000, 0), (1000, 6), (500, 0), (1000, -6), (500, 0)):
        for _ in range(int(meters / 3)):
            distances.append(distance)
            altitudes.append(altitude)
            distance += 3
            altitude += 3 * grade / 100
    return distances, altitudes


def test_pivots_ignorent_les_petites_contre_pentes():
    assert _pivots([0, 5, 12, 30, 28, 25, 40, 60, 50, 45, 30, 10, 12, 8]) == [0, 7, 13]
    assert _pivots([0, 2, 4, 3, 1]) == [0]


def test_montee_et_descente_detectees():
    distances, altitudes = _hill_course()
    climbs = detect_climbs(_detail(distances, altitudes, heart_rates=[150] * len(distances)))

    assert [climb["kind"] for climb in climbs] == ["climb", "descent"]
    climb, descent = climbs
    assert 55 <= climb["elevation_m"] <= 60
    assert 5 <= climb["grade_percent"] <= 6.5
    assert 900 <= climb["distance_m"] <= 1100
    assert climb["average_heart_rate"] == 150
    # 1 km à 3 m/s ≈ 333 s : VAM ≈ 60 m en 333 s ≈ 650 m/h.
    assert 550 <= climb["vertical_speed_m_per_hour"] <= 700
    assert descent["grade_percent"] < 0
    assert descent["vertical_speed_m_per_hour"] is None


def test_terrain_plat_sans_montee():
    distances = [index * 3.0 for index in range(1000)]
    assert detect_climbs(_detail(distances, [100.0] * 1000)) == []
    assert detect_climbs(_detail(distances)) == []
    assert detect_climbs(None) == []


def test_meilleurs_efforts_en_course():
    # 3 km à 4 m/s puis 3 km à 5 m/s : le meilleur km est dans la 2e partie.
    distances, distance = [], 0.0
    for speed in [4.0] * 750 + [5.0] * 600:
        distances.append(distance)
        distance += speed
    efforts = best_efforts(_detail(distances, heart_rates=[160] * len(distances)), "Course extérieure")

    labels = [effort["label"] for effort in efforts["distances"]]
    assert labels == ["400 m", "1 km", "5 km"]
    one_km = efforts["distances"][1]
    assert one_km["duration_seconds"] == 200
    assert one_km["pace_seconds_per_km"] == 200
    assert one_km["start_distance_m"] >= 3000
    assert one_km["average_heart_rate"] == 160
    # Pas de distance repère en natation ou à vélo.
    assert best_efforts(_detail(distances), "Natation piscine")["distances"] == []


def test_meilleures_puissances():
    distances = [index * 3.0 for index in range(400)]
    watts = [200] * 300 + [400] * 100
    efforts = best_efforts(_detail(distances, watts=watts), "Trail")
    assert efforts["power"] == [
        {"label": "1 min", "duration_seconds": 60, "watts": 400},
        {"label": "5 min", "duration_seconds": 300, "watts": 266},
    ]


def test_sports_de_course():
    assert is_running_sport("Trail")
    assert is_running_sport("TrailRun")
    assert is_running_sport("Course extérieure")
    assert not is_running_sport("Natation piscine")
    assert not is_running_sport(None)


def test_courbe_avec_cadence_et_puissance():
    distances = [index * 3.0 for index in range(10)]
    chart = build_chart(_detail(distances, watts=[250] * 10, cadence=[88] * 10))
    # Cadence par jambe doublée.
    assert chart[0]["cadence"] == 176
    assert chart[0]["power"] == 250
    assert chart[0]["adjusted_pace_seconds_per_km"] is None


def test_ressenti_coros_et_intervals():
    detail = {"text": "Training Focus: Tempo\nPerceived Effort: Somewhat Tired"}
    assert coros_perceived_effort(detail) == {
        "source": "coros", "level": 4, "label": "Plutôt fatigué", "raw": "Somewhat Tired",
    }
    assert coros_perceived_effort('"Perceived Effort: Very Easy"')["level"] == 1
    assert coros_perceived_effort("Perceived Effort: Easy")["label"] == "Facile"
    assert coros_perceived_effort("Perceived Effort: Moderate")["level"] == 3
    assert coros_perceived_effort("Perceived Effort: Bizarre")["level"] is None
    assert coros_perceived_effort("Average Pace: 5:52 /km") is None

    assert athlete_feel(intervals_feel=2)["label"] == "Bonnes sensations"
    assert athlete_feel(intervals_feel=9) is None
    # La note de la montre prime.
    assert athlete_feel(coros_activity_detail=detail, intervals_feel=1)["source"] == "coros"


def _zones(z1, z2, z3, z4, z5):
    return [
        {"zone": "Z1", "max_bpm": 140, "percent": z1},
        {"zone": "Z2", "max_bpm": 152, "percent": z2},
        {"zone": "Z3", "max_bpm": 162, "percent": z3},
        {"zone": "Z4", "max_bpm": 170, "percent": z4},
        {"zone": "Z5", "max_bpm": 190, "percent": z5},
    ]


def _analysis(feel_level, feel_label, zones, climbs=()):
    return analyze_activity(ActivityAnalysisInput(
        sport_type="Trail",
        moving_time_seconds=3600,
        distance_m=10_000,
        elevation_gain_m=50,
        average_cadence=None,
        detail=None,
        heart_rate_zones=zones,
        feel_level=feel_level,
        feel_label=feel_label,
        climbs=list(climbs),
    ))


def test_ressenti_difficile_sur_sortie_facile():
    analysis = _analysis(4, "Plutôt fatigué", _zones(60, 30, 10, 0, 0))
    assert analysis.summary == "Sortie d'endurance, mais ressentie difficile."
    assert any("fatigue accumulée" in text for text in analysis.observations)
    assert any("allège les deux prochains jours" in text for text in analysis.advice)
    assert analysis.metrics["feel_level"] == 4.0


def test_ressenti_facile_sur_seance_intense():
    analysis = _analysis(2, "Facile", _zones(40, 20, 20, 15, 5))
    assert any("tu es en forme" in text for text in analysis.observations)
    assert not any("allège" in text for text in analysis.advice)


def test_ressenti_seul_suffit_pour_une_analyse():
    analysis = _analysis(5, "Épuisé", [])
    assert analysis is not None
    assert any("repos" in text for text in analysis.advice)
    assert _analysis(None, None, []) is None


def test_montees_dans_l_analyse():
    climbs = [
        {"kind": "climb", "elevation_m": 46, "grade_percent": 5.7, "vertical_speed_m_per_hour": 512},
        {"kind": "descent", "elevation_m": 39, "grade_percent": -5.5, "vertical_speed_m_per_hour": None},
        {"kind": "climb", "elevation_m": 60, "grade_percent": 5.6, "vertical_speed_m_per_hour": 480},
    ]
    analysis = _analysis(None, None, [], climbs)
    assert analysis.observations == (
        "2 montées marquantes (106 m de D+), la plus grosse : 60 m à 5,6 %, grimpée à 480 m/h.",
    )
