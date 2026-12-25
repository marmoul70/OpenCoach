"""Allures de travail ajustées à la chaleur, au vent et au froid."""

from datetime import date, timedelta

from opencoach.coaching.personal_advice import AthleteAdviceContext, WeatherSummary, build_personal_advice
from opencoach.coaching.weather_pace import adjust_for_heat, weather_pace_message
from opencoach.models import TrainingSession

TODAY = date(2027, 7, 1)
PRESCRIPTION = {"intensity": {"targets": [
    {"reference": "heart_rate", "minimum": 163, "maximum": 170},
    {"reference": "vma_percent", "pace_fastest_seconds_per_km": 279.1, "pace_slowest_seconds_per_km": 289.2},
]}}


def test_chaleur_ralentit_l_allure():
    assert adjust_for_heat(280, 290, 21) is None
    heat = adjust_for_heat(280, 290, 28)
    assert heat.extra_seconds_per_km == 8 and heat.percent == 3.0
    assert round(heat.slowest_seconds_per_km) == 299


def test_message_chaleur_frais_vent_froid():
    hot = weather_pace_message(fastest=279.1, slowest=289.2, min_temperature_c=16, max_temperature_c=28, max_wind_kmh=10)
    assert "vise 4:47 à 4:58/km sur le travail au lieu de 4:39 à 4:49/km (+8 s/km)" in hot
    assert "Ou cours au frais (16 °C au plus bas)" in hot
    sticky = weather_pace_message(fastest=279.1, slowest=289.2, min_temperature_c=24, max_temperature_c=33, max_wind_kmh=None)
    assert "au frais" not in sticky
    windy = weather_pace_message(fastest=279.1, slowest=289.2, min_temperature_c=8, max_temperature_c=14, max_wind_kmh=35)
    assert windy.startswith("Vent jusqu'à 35 km/h") and "Tiens l'effort" in windy
    cold = weather_pace_message(fastest=279.1, slowest=289.2, min_temperature_c=-3, max_temperature_c=2, max_wind_kmh=5)
    assert cold.startswith("Grand froid")
    assert weather_pace_message(fastest=279.1, slowest=289.2, min_temperature_c=8, max_temperature_c=17, max_wind_kmh=10) is None


def _session(kind="threshold", days=0, prescription=PRESCRIPTION):
    return TrainingSession(id=None, date=TODAY + timedelta(days=days), type=kind, sport_type="Run", title="Seuil",
                           description="", duration_minutes=60, prescription=prescription)


def test_plus_dans_pour_toi():
    context = AthleteAdviceContext(weather=WeatherSummary(min_temperature_c=17, max_temperature_c=29))
    assert not any(item.title == "Ton allure du jour" for item in build_personal_advice(_session(), context, today=TODAY))


# --- Proposition validée ou refusée par l'athlète ------------------------------

import copy  # noqa: E402

from opencoach.coaching.weather_pace import with_weather_paces, without_weather_paces  # noqa: E402

FULL = {
    "intensity": copy.deepcopy(PRESCRIPTION["intensity"]),
    "blocks": [
        {"phase": "warmup", "intensity": copy.deepcopy(PRESCRIPTION["intensity"])},
        {"phase": "main", "intensity": copy.deepcopy(PRESCRIPTION["intensity"])},
        {"phase": "cooldown", "intensity": copy.deepcopy(PRESCRIPTION["intensity"])},
    ],
}


def test_allures_validees_puis_annulees():
    accepted = with_weather_paces(FULL, percent=3.0, temperature_c=28)
    work = accepted["intensity"]["targets"][1]
    assert work["pace_fastest_seconds_per_km"] == 287.47
    assert accepted["intensity"]["targets"][0] == FULL["intensity"]["targets"][0]  # la FC ne bouge pas
    assert accepted["blocks"][0] == FULL["blocks"][0] and accepted["blocks"][2] == FULL["blocks"][2]
    assert accepted["blocks"][1]["intensity"]["targets"][1]["pace_slowest_seconds_per_km"] == 297.88
    assert accepted["weather_pace"]["decision"] == "accepted"
    # Revalider ne cumule pas les ralentissements.
    again = with_weather_paces(accepted, percent=3.0, temperature_c=28)
    assert again["intensity"] == accepted["intensity"]
    back = without_weather_paces(accepted)
    assert back["intensity"] == FULL["intensity"] and back["blocks"] == FULL["blocks"]
    assert back["weather_pace"]["decision"] == "declined"


def test_service_proposer_valider_refuser():
    from uuid import uuid4

    import pytest
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, User
    from opencoach.database.models.training_session import TrainingSession as TrainingSessionModel
    from opencoach.services.weather_pace import decide_weather_pace, weather_pace_proposal

    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    hot = lambda day: WeatherSummary(min_temperature_c=17, max_temperature_c=28)  # noqa: E731
    with sessionmaker(bind=engine)() as db:
        user = User(id=uuid4(), email="camille@example.test")
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(user)
        db.flush()
        db.add(profile)
        session_id = uuid4()
        db.add(TrainingSessionModel(
            id=session_id, athlete_profile_id=profile.id, date=TODAY, type="threshold", sport_type="Run",
            title="Seuil", description="", duration_minutes=60, intensity="hard", status="planned",
            prescription=copy.deepcopy(FULL),
        ))
        db.commit()
        proposal = weather_pace_proposal(db, profile.id, session_id, today=TODAY, weather_loader=hot)
        assert proposal.status == "proposed" and proposal.adjusted == ("4:47", "4:58") and not proposal.on_watch
        assert decide_weather_pace(db, profile.id, session_id, "accept", today=TODAY, weather_loader=hot)
        accepted = weather_pace_proposal(db, profile.id, session_id, today=TODAY, weather_loader=hot)
        assert accepted.status == "accepted" and accepted.planned == ("4:39", "4:49") and accepted.adjusted == ("4:47", "4:58")
        assert decide_weather_pace(db, profile.id, session_id, "decline", today=TODAY, weather_loader=hot)
        row = db.get(TrainingSessionModel, session_id)
        assert row.prescription["intensity"] == FULL["intensity"]
        declined = weather_pace_proposal(db, profile.id, session_id, today=TODAY, weather_loader=hot)
        assert declined.status == "declined"
        # Trop loin : rien n'est proposé ; autre athlète : introuvable.
        assert weather_pace_proposal(db, profile.id, session_id, today=TODAY - timedelta(days=3), weather_loader=hot) is None
        with pytest.raises(LookupError):
            weather_pace_proposal(db, uuid4(), session_id, today=TODAY, weather_loader=hot)
    engine.dispose()


def test_rappel_de_la_veille_par_temps_chaud():
    from opencoach.coaching.weather_pace import heat_window, reminder_heat_note
    from opencoach.planning.sessions.watch_guidance import PACE_GUIDED_SESSION_TYPES

    hours = [(hour, 14 + max(0, 12 - abs(hour - 16) * 2)) for hour in range(24)]  # 26 °C à 16 h
    window = heat_window(hours)
    assert window == (14, 19, 26)
    note = reminder_heat_note(session_type="threshold", has_paces=True, window=window, pace_guided_types=PACE_GUIDED_SESSION_TYPES)
    assert note.startswith("Demain chaud : jusqu'à 26 °C, plus de 22 °C de 14 h à 19 h.")
    assert "pense à alléger la séance" in note
    assert reminder_heat_note(session_type="aerobic_easy", has_paces=True, window=window, pace_guided_types=PACE_GUIDED_SESSION_TYPES) is None
    assert heat_window([(hour, 18.0) for hour in range(24)]) is None
