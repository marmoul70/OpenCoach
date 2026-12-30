"""Analyse du coach d'une sortie et conseils pour la suite."""

from opencoach.coaching.activity_analysis import (
    ActivityAnalysisInput,
    analyze_activity,
    cardiac_drift_percent,
    pace_split_percent,
)
from opencoach.models import ActivityDetail, ActivityStream, ActivityStreams


def _detail(speeds, heart_rates, *, adjusted=None):
    count = len(speeds)
    streams = ActivityStreams(
        time=ActivityStream("time", tuple(range(count))),
        velocity_smooth=ActivityStream("velocity_smooth", tuple(speeds)),
        heartrate=ActivityStream("heartrate", tuple(heart_rates)),
        grade_adjusted_speed=(
            ActivityStream("grade_adjusted_speed", tuple(adjusted)) if adjusted else None
        ),
    )
    return ActivityDetail(provider_activity_id="1", streams=streams)


def _zones(z1, z2, z3, z4, z5):
    return [
        {"zone": "Z1", "max_bpm": 140, "percent": z1},
        {"zone": "Z2", "max_bpm": 152, "percent": z2},
        {"zone": "Z3", "max_bpm": 162, "percent": z3},
        {"zone": "Z4", "max_bpm": 170, "percent": z4},
        {"zone": "Z5", "max_bpm": 190, "percent": z5},
    ]


HOUR = 3600


def test_derive_cardiaque_et_gestion_de_l_allure():
    half = HOUR // 2
    detail = _detail([3.0] * HOUR, [140] * half + [154] * half)
    # Les 10 premières minutes (échauffement) ne comptent pas.
    assert cardiac_drift_percent(detail) == 8.1
    assert pace_split_percent(detail) == 0.0

    faster = _detail([3.0] * half + [3.3] * half, [145] * HOUR)
    assert pace_split_percent(faster) == 10.0


def test_sortie_trop_courte_sans_derive():
    assert cardiac_drift_percent(_detail([3.0] * 600, [140] * 600)) is None


def test_endurance_maitrisee():
    analysis = analyze_activity(ActivityAnalysisInput(
        sport_type="Course extérieure",
        moving_time_seconds=HOUR,
        distance_m=10_000,
        elevation_gain_m=50,
        average_cadence=178,
        detail=_detail([3.0] * HOUR, [140] * HOUR),
        heart_rate_zones=_zones(60, 30, 10, 0, 0),
        session_type="aerobic_easy",
    ))

    assert analysis.summary == "Sortie d'endurance, bien maîtrisée."
    assert analysis.observations[0].startswith("Sortie en endurance : 90 %")
    assert any("Dérive cardiaque faible" in text for text in analysis.observations)
    assert any("178 pas/min" in text for text in analysis.observations)
    assert analysis.advice == ("Récupération normale : tu peux suivre le programme prévu.",)


def test_seance_facile_trop_appuyee_et_longue():
    half = HOUR
    analysis = analyze_activity(ActivityAnalysisInput(
        sport_type="Course extérieure",
        moving_time_seconds=2 * HOUR,
        distance_m=20_000,
        elevation_gain_m=100,
        average_cadence=80,  # cadence par jambe → 160 pas/min
        detail=_detail([3.0] * 2 * HOUR, [140] * half + [160] * half),
        heart_rate_zones=_zones(30, 30, 30, 8, 2),
        session_type="long_endurance",
    ))

    assert analysis.summary == "Séance intense, avec une fin difficile."
    assert analysis.metrics["cardiac_drift_percent"] == 12.9
    advice = " ".join(analysis.advice)
    assert "48 h" in advice
    assert "reste sous 152 bpm" in advice
    assert "bois régulièrement" in advice
    assert "glucides" in advice
    assert "gammes" in advice
    assert any("160 pas/min" in text for text in analysis.observations)


def test_trail_sans_allure_ajustee_ignore_derive_et_allure():
    half = HOUR // 2
    data = dict(
        sport_type="Trail",
        moving_time_seconds=HOUR,
        distance_m=8_000,
        elevation_gain_m=400,
        average_cadence=170,
        heart_rate_zones=_zones(50, 40, 10, 0, 0),
    )
    raw = analyze_activity(ActivityAnalysisInput(
        detail=_detail([2.0] * half + [3.5] * half, [150] * HOUR), **data,
    ))
    assert raw.metrics["cardiac_drift_percent"] is None
    assert raw.metrics["pace_split_percent"] is None
    assert any("50 m de D+ par km" in text for text in raw.observations)

    adjusted = analyze_activity(ActivityAnalysisInput(
        detail=_detail([2.0] * half + [3.5] * half, [150] * HOUR, adjusted=[3.0] * HOUR),
        **data,
    ))
    assert adjusted.metrics["pace_split_percent"] == 0.0
    assert any("allure ajustée à la pente" in text for text in adjusted.observations)


def test_sans_donnee_pas_d_analyse():
    assert analyze_activity(ActivityAnalysisInput(
        sport_type="Natation piscine",
        moving_time_seconds=1800,
        distance_m=1500,
        elevation_gain_m=None,
        average_cadence=None,
        detail=None,
    )) is None


def test_course_jugee_comme_une_course():
    """Du Z3 en course n'est pas une faute, et le bilan donne la récupération."""

    analysis = analyze_activity(ActivityAnalysisInput(
        sport_type="Trail", moving_time_seconds=9000, distance_m=21000,
        elevation_gain_m=700, average_cadence=160, detail=None,
        heart_rate_zones=_zones(5, 15, 50, 25, 5), session_type="long_endurance",
        is_race=True,
    ))

    text = " ".join(analysis.observations + analysis.advice)
    assert "Intensité de ta course : 20 % du temps en Z1–Z2, 50 % en Z3" in text
    assert "Trop de Z3" not in text
    assert "Cadence" not in text
    assert "Séance" not in text
    assert analysis.summary == "Course analysée."


def test_yoga_et_renfo_sans_analyse_cardiaque():
    # Une séance de yoga n'est pas « une sortie d'endurance qui développe le moteur aérobie ».
    # Cardio extérieur (« GPS Cardio » COROS, code 401) : un renfo fait dehors.
    for sport in ("Yoga", "Renforcement musculaire", "Cardio extérieur", "Cardio en salle", "Entraînement hybride"):
        assert analyze_activity(ActivityAnalysisInput(
            sport_type=sport,
            moving_time_seconds=1500,
            distance_m=None,
            elevation_gain_m=None,
            average_cadence=None,
            detail=None,
            heart_rate_zones=_zones(100, 0, 0, 0, 0),
            session_type=None,
        )) is None


def test_code_coros_401_reconnu():
    from opencoach.integrations.coros.activity_mapper import SPORT_NAMES

    assert SPORT_NAMES[401] == "Cardio extérieur"
