from datetime import date, time

from opencoach.planning.race_timing import (
    LongRun,
    dark_minutes,
    night_session_note,
    race_timing_advice,
)

FEB = date(2027, 2, 6)


def test_course_du_soir_entierement_de_nuit():
    assert dark_minutes(FEB, time(19, 30), 360) == 360
    advice = race_timing_advice(
        race_date=FEB, start_time=time(19, 30), duration_minutes=360, today=date(2026, 12, 29),
        long_runs=[LongRun(date(2027, 1, 10), 130), LongRun(date(2026, 12, 20), 120), LongRun(date(2027, 2, 1), 90)],
        trail=True,
    )
    assert advice is not None and advice.kind == "night"
    assert "toute ta course se fait de nuit" in advice.summary
    assert "arrivée vers 1 h 30" in advice.summary
    assert advice.status == "active"
    text = " ".join(advice.lines)
    # Seules les sorties longues de la fenêtre d'essai sont citées (pas la passée, pas celle de J-5).
    assert "dimanche 10 janvier (2 h 10)" in text
    assert "20 décembre" not in text and "1 février" not in text
    assert "frontale" in text and "Après minuit" in text and "descente" in text


def test_derniers_jours_repos_et_sommeil():
    advice = race_timing_advice(
        race_date=FEB, start_time=time(19, 30), duration_minutes=360, today=date(2027, 2, 1),
    )
    assert advice is not None and advice.status == "late"
    assert any("sieste" in line for line in advice.lines)


def test_matin_dans_le_noir_court_ou_long():
    # 10 km à 8 h fin février : il fait jour (lever vers 7 h 55 en février, approché).
    assert race_timing_advice(
        race_date=date(2027, 2, 28), start_time=time(8, 0), duration_minutes=75, today=date(2027, 1, 15),
    ) is None
    # Départ à 5 h en janvier, 4 h de course : plus de 45 min dans le noir.
    advice = race_timing_advice(
        race_date=date(2027, 1, 20), start_time=time(5, 0), duration_minutes=240, today=date(2026, 12, 29),
    )
    assert advice is not None and advice.kind == "night"
    assert "de ta course se font de nuit" in advice.summary


def test_depart_matinal_et_heures_chaudes():
    early = race_timing_advice(
        race_date=date(2027, 6, 20), start_time=time(6, 30), duration_minutes=180, today=date(2027, 5, 1),
    )
    assert early is not None and early.kind == "early"
    hot = race_timing_advice(
        race_date=date(2027, 7, 10), start_time=time(13, 0), duration_minutes=120, today=date(2027, 6, 1),
    )
    assert hot is not None and hot.kind == "midday"
    # Même heure en hiver : rien.
    assert race_timing_advice(
        race_date=date(2027, 1, 10), start_time=time(13, 0), duration_minutes=120, today=date(2026, 12, 20),
    ) is None


def test_rien_sans_heure_ou_trop_loin():
    assert race_timing_advice(race_date=FEB, start_time=None, duration_minutes=360, today=date(2026, 12, 29)) is None
    assert race_timing_advice(
        race_date=FEB, start_time=time(19, 30), duration_minutes=360, today=date(2026, 11, 1),
    ) is None


def test_consigne_d_une_sortie_longue():
    note = night_session_note(
        race_name="Course A", race_date=FEB, start_time=time(19, 30), duration_minutes=360,
        session_date=date(2027, 1, 10),
    )
    assert note is not None and "Course A part à 19 h 30" in note[1]
    assert night_session_note(
        race_name="Course A", race_date=FEB, start_time=time(19, 30), duration_minutes=360,
        session_date=date(2027, 2, 1),
    ) is None


def test_route_de_la_course_donne_l_essai_de_nuit():
    from datetime import timedelta
    from uuid import uuid4

    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from sqlalchemy.pool import StaticPool

    from opencoach.api.app import app
    from opencoach.authentication.dependencies import get_current_athlete_profile_id
    from opencoach.database.base import Base
    from opencoach.database.models import AthleteProfile, Race, TrainingSession, User
    from opencoach.database.session import get_db

    today = date.today()
    race_day = today + timedelta(days=40)
    run_day = today + timedelta(days=12)
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        user = User(id=uuid4(), email=f"{uuid4()}@example.test")
        db.add(user)
        db.flush()
        profile = AthleteProfile(id=uuid4(), user_id=user.id)
        db.add(profile)
        db.flush()
        race = Race(
            athlete_profile_id=profile.id, date=race_day, name="Course A", location="", race_type="trail",
            priority="training", distance_km=42, elevation_gain_m=1300, status="planned", notes="",
            start_time=time(19, 30), target_time_minutes=360,
        )
        db.add(race)
        db.add(TrainingSession(
            id=uuid4(), athlete_profile_id=profile.id, date=run_day, type="long_endurance", sport_type="Run",
            title="Sortie longue", description="", duration_minutes=130, intensity="easy", status="planned",
        ))
        db.commit()
        ids = (profile.id, race.id)

    def _db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_athlete_profile_id] = lambda: ids[0]
    try:
        response = TestClient(app).get(f"/api/races/{ids[1]}/acclimatization")
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
    assert response.status_code == 200
    night = next(item for item in response.json()["items"] if item["kind"] == "night")
    assert night["title"] == "Courir de nuit"
    assert "(2 h 10)" in night["lines"][0]
